/**
 * Agent runtime: loads templates, drives the model loop, executes tool calls,
 * persists state durably, and publishes live SSE events.
 *
 * State machine:
 *   queued -> planning -> running -> waiting_approval -> running -> completed
 *   queued -> planning -> running -> failed
 *   queued/running -> cancelled
 */

import { prisma } from '@/lib/db/prisma';
import { getProvider } from '@/lib/model-providers/registry';
import type { ChatMessage, ToolDefinition as ProviderToolDef } from '@/lib/model-providers/types';
import { ensureToolsRegistered, getTool, listTools } from '@/lib/tools';
import { ensureTemplatesRegistered, getTemplate } from './templates/registry';
import type { AgentTemplate } from './templates/types';
import { publishAgentEvent, publishMissionEvent } from './sse';
import type { AgentRun, AgentTemplateId, Project } from '@prisma/client';
import { enqueueMissionOrchestration } from './queue';

// Make sure tools/templates are registered before the worker starts processing.
ensureToolsRegistered();
ensureTemplatesRegistered();

const MAX_ITERATIONS = 6; // hard ceiling per agent run

export interface RunAgentOptions {
  agentRunId: string;
  resume?: boolean;
}

export async function runAgent({ agentRunId, resume }: RunAgentOptions): Promise<void> {
  const run = await prisma.agentRun.findUnique({
    where: { id: agentRunId },
    include: { mission: { include: { project: true } } },
  });
  if (!run) throw new Error(`agentRun ${agentRunId} not found`);
  if (run.status === 'cancelled' || run.status === 'completed') return;

  const template = getTemplate(run.agentType);
  const provider = getProvider(run.modelProvider);
  const project = run.mission.project;

  await updateStatus(agentRunId, 'planning');
  if (!run.startedAt) {
    await prisma.agentRun.update({
      where: { id: agentRunId },
      data: { startedAt: new Date(), currentStep: 'Loading mission context' },
    });
  }
  await emit(agentRunId, run.missionId, {
    type: 'status_change',
    status: 'planning',
    title: run.title,
    agentType: run.agentType,
  });

  await updateStatus(agentRunId, 'running');
  await emit(agentRunId, run.missionId, {
    type: 'status_change',
    status: 'running',
    title: run.title,
    agentType: run.agentType,
  });

  // Build the initial user message from the template.
  const messages: ChatMessage[] = [
    {
      role: 'user',
      content: template.buildObjective(run.mission.objective, project.name),
    },
  ];

  let toolCallsUsed = run.toolCallsUsed;
  let budgetUsedUsd = run.budgetUsedUsd;
  const startTime = Date.now();
  let iteration = 0;
  let createdArtifactIds: string[] = [];
  let lastAssistantText = '';
  let approvalRequested = false;

  while (iteration < MAX_ITERATIONS) {
    iteration += 1;
    await prisma.agentRun.update({
      where: { id: agentRunId },
      data: { currentStep: `Iteration ${iteration}` },
    });

    const allowedTools = providerToolDefs(template);
    const meta = {
      agentType: run.agentType,
      missionId: run.missionId,
      missionTitle: run.mission.title,
      missionObjective: run.mission.objective,
      projectId: project.id,
      projectName: project.name,
      iteration: iteration - 1,
      splitDate: meta_splitDate(run.mission.metadata),
      runResume: !!resume,
    };

    const stream = provider.stream(run.modelName, {
      systemPrompt: template.systemPrompt,
      messages,
      tools: allowedTools,
      temperature: 0.2,
      meta,
    });

    let assistantText = '';
    const queuedToolCalls: { id: string; toolName: string; arguments: Record<string, unknown> }[] = [];
    let finishReason: string = 'stop';

    for await (const chunk of stream) {
      if (chunk.kind === 'text' && chunk.text) {
        assistantText += chunk.text;
        // Stream text to UI via SSE without writing every chunk to DB
        await emit(agentRunId, run.missionId, { type: 'thought_chunk', text: chunk.text });
      } else if (chunk.kind === 'tool_call' && chunk.toolCall) {
        queuedToolCalls.push(chunk.toolCall);
      } else if (chunk.kind === 'finish' && chunk.finish) {
        finishReason = chunk.finish.reason;
        if (chunk.finish.usage) {
          budgetUsedUsd += chunk.finish.usage.estimatedCostUsd ?? 0;
        }
      }
    }

    if (assistantText.trim()) {
      lastAssistantText = assistantText.trim();
      await prisma.agentEvent.create({
        data: {
          agentRunId,
          type: 'thought_summary',
          content: lastAssistantText,
        },
      });
    }

    messages.push({
      role: 'assistant',
      content: assistantText,
      toolCalls: queuedToolCalls,
    });

    if (queuedToolCalls.length === 0) break;

    for (const tc of queuedToolCalls) {
      const tool = getTool(tc.toolName);
      if (!tool) {
        await prisma.agentEvent.create({
          data: {
            agentRunId,
            type: 'error',
            content: `Unknown tool '${tc.toolName}' requested by model.`,
          },
        });
        continue;
      }

      // Resolve placeholder references (e.g. mock scripts use "__last_artifact__"
      // because they do not see prior tool results).
      const resolvedArguments = resolvePlaceholders(tc.arguments, { lastArtifactId: createdArtifactIds[createdArtifactIds.length - 1] });
      const tcRow = await prisma.toolCall.create({
        data: {
          agentRunId,
          toolName: tool.name,
          input: resolvedArguments as any,
          status: 'pending',
        },
      });
      await emit(agentRunId, run.missionId, {
        type: 'tool_call',
        toolName: tool.name,
        toolCallId: tcRow.id,
        input: resolvedArguments,
      });
      const startedAt = Date.now();
      try {
        const parsed = tool.inputSchema.parse(resolvedArguments);
        const result = await runWithTimeout(
          tool.handler(parsed, {
            organizationId: '', // not yet plumbed; tools that need it can read from project
            projectId: project.id,
            missionId: run.missionId,
            agentRunId,
          }),
          tool.timeoutMs,
        );
        const durationMs = Date.now() - startedAt;
        budgetUsedUsd += tool.costEstimateUsd;
        toolCallsUsed += 1;
        await prisma.toolCall.update({
          where: { id: tcRow.id },
          data: {
            status: 'completed',
            output: (result ?? null) as any,
            durationMs,
            costUsd: tool.costEstimateUsd,
          },
        });
        await prisma.agentEvent.create({
          data: {
            agentRunId,
            type: 'tool_result',
            content: `${tool.name} completed in ${durationMs}ms`,
            metadata: { toolCallId: tcRow.id, toolName: tool.name } as any,
          },
        });
        await emit(agentRunId, run.missionId, {
          type: 'tool_result',
          toolCallId: tcRow.id,
          toolName: tool.name,
          ok: true,
          durationMs,
          output: summarizeForStream(result),
        });

        if (tool.name === 'create_artifact' || tool.name === 'build_qualification_dossier' || tool.name === 'create_lab_work_instruction' || tool.name === 'create_mes_change_request') {
          const aid = (result as any)?.artifactId as string | undefined;
          if (aid) {
            createdArtifactIds.push(aid);
            await prisma.agentEvent.create({
              data: {
                agentRunId,
                type: 'artifact_created',
                content: `Artifact ${aid} created via ${tool.name}.`,
                metadata: { artifactId: aid } as any,
              },
            });
            await emit(agentRunId, run.missionId, { type: 'artifact_created', artifactId: aid });
          }
        }
        if (tool.name === 'request_approval') {
          approvalRequested = true;
          await prisma.agentEvent.create({
            data: {
              agentRunId,
              type: 'approval_requested',
              content: 'Agent requested approval.',
              metadata: { approvalId: (result as any)?.approvalId } as any,
            },
          });
          await emit(agentRunId, run.missionId, {
            type: 'approval_requested',
            approvalId: (result as any)?.approvalId,
          });
        }

        // Append a tool message into context for next iteration
        messages.push({
          role: 'tool',
          toolCallId: tc.id,
          name: tool.name,
          content: safeStringify(result).slice(0, 8000),
        });
      } catch (err) {
        const msg = (err as Error).message ?? String(err);
        await prisma.toolCall.update({
          where: { id: tcRow.id },
          data: { status: 'failed', errorMessage: msg, durationMs: Date.now() - startedAt },
        });
        await prisma.agentEvent.create({
          data: { agentRunId, type: 'error', content: `${tool.name} failed: ${msg}` },
        });
        await emit(agentRunId, run.missionId, {
          type: 'tool_result',
          toolCallId: tcRow.id,
          toolName: tool.name,
          ok: false,
          error: msg,
        });
        messages.push({
          role: 'tool',
          toolCallId: tc.id,
          name: tool.name,
          content: JSON.stringify({ error: msg }),
        });
      }

      // Hard caps
      if (toolCallsUsed >= run.maxToolCalls) {
        await prisma.agentEvent.create({
          data: {
            agentRunId,
            type: 'budget_warning',
            content: `Tool-call cap reached (${run.maxToolCalls}).`,
          },
        });
        break;
      }
      if (budgetUsedUsd >= run.maxBudgetUsd) {
        await prisma.agentEvent.create({
          data: {
            agentRunId,
            type: 'budget_warning',
            content: `Budget cap reached ($${run.maxBudgetUsd}).`,
          },
        });
        break;
      }
      if (Date.now() - startTime >= run.maxRuntimeMs) {
        await prisma.agentEvent.create({
          data: {
            agentRunId,
            type: 'budget_warning',
            content: `Runtime cap reached (${run.maxRuntimeMs}ms).`,
          },
        });
        break;
      }
    }

    // Update the live counters once per iteration.
    await prisma.agentRun.update({
      where: { id: agentRunId },
      data: { toolCallsUsed, budgetUsedUsd },
    });

    if (approvalRequested) {
      await updateStatus(agentRunId, 'waiting_approval');
      await emit(agentRunId, run.missionId, {
        type: 'status_change',
        status: 'waiting_approval',
        title: run.title,
        agentType: run.agentType,
      });
      // Re-orchestrate so the mission can mark itself "waiting_review" if needed
      await enqueueMissionOrchestration(run.missionId, 'monitor', { delayMs: 200 });
      return;
    }
    if (finishReason === 'stop') break;
  }

  const confidence = template.scoreConfidence([]) ?? null;
  await prisma.agentRun.update({
    where: { id: agentRunId },
    data: {
      status: 'completed',
      completedAt: new Date(),
      resultSummary: lastAssistantText.slice(0, 4000),
      confidence,
      currentStep: 'Completed',
    },
  });
  await emit(agentRunId, run.missionId, {
    type: 'status_change',
    status: 'completed',
    title: run.title,
    agentType: run.agentType,
  });

  // Tell the orchestrator we just finished so it can decide whether to spawn the synthesizer.
  await enqueueMissionOrchestration(run.missionId, 'monitor', { delayMs: 100 });
}

function providerToolDefs(template: AgentTemplate): ProviderToolDef[] {
  return template.allowedTools
    .map((name) => getTool(name))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map((t) => ({
      name: t.name,
      description: t.description,
      parametersSchema: t.toJsonSchema(),
    }));
}

async function updateStatus(
  agentRunId: string,
  status: AgentRun['status'],
): Promise<void> {
  await prisma.agentRun.update({ where: { id: agentRunId }, data: { status } });
}

async function emit(agentRunId: string, missionId: string, ev: Record<string, unknown>) {
  await Promise.all([
    publishAgentEvent(agentRunId, ev),
    publishMissionEvent(missionId, { ...ev, agentRunId }),
  ]);
}

function meta_splitDate(meta: any): string {
  if (meta && typeof meta === 'object' && typeof meta.splitDate === 'string') return meta.splitDate;
  return '2026-04-08T00:00:00.000Z'; // baseDate + 7 days = maintenance day
}

function safeStringify(v: unknown): string {
  try {
    return JSON.stringify(v);
  } catch {
    return '';
  }
}

function runWithTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

function resolvePlaceholders<T>(input: T, ctx: { lastArtifactId?: string }): T {
  if (input == null) return input;
  if (typeof input === 'string') {
    if (input.startsWith('__last') && ctx.lastArtifactId) {
      return ctx.lastArtifactId as unknown as T;
    }
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((v) => resolvePlaceholders(v, ctx)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[k] = resolvePlaceholders(v, ctx);
    }
    return out as unknown as T;
  }
  return input;
}

function summarizeForStream(v: unknown): unknown {
  // Truncate huge tool outputs for the SSE stream so the client doesn't get DDoSed.
  if (v == null) return null;
  if (typeof v !== 'object') return v;
  const s = JSON.stringify(v);
  if (s.length <= 4000) return v;
  return { __truncated: true, preview: s.slice(0, 4000) + '…', size: s.length };
}

type _UsedProjectType = Project;
