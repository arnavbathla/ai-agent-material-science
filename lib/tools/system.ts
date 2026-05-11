import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { registerTool } from './registry';
import { AgentTemplateId } from '@prisma/client';

registerTool({
  name: 'spawn_agent',
  description: 'Spawn a sibling agent for the current mission.',
  category: 'system',
  permission: 'mission:create',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: z.object({
    agentType: z.enum([
      'root_cause',
      'supplier_batch',
      'process_telemetry',
      'vision',
      'degradation',
      'next_best_experiment',
      'process_window',
      'qualification',
      'mission_synthesizer',
    ]),
    title: z.string(),
    objective: z.string(),
    modelProvider: z.string().optional(),
    modelName: z.string().optional(),
  }),
  async handler(input, ctx) {
    if (!ctx.missionId) throw new Error('requires missionId');
    const created = await prisma.agentRun.create({
      data: {
        missionId: ctx.missionId,
        agentType: input.agentType as AgentTemplateId,
        title: input.title,
        objective: input.objective,
        modelProvider: input.modelProvider ?? 'local-mock',
        modelName: input.modelName ?? 'mock-materials-1',
      },
    });
    // We do NOT enqueue here; the orchestrator monitors agent table and enqueues new ones.
    // (Worker also picks them up via direct enqueue from API for explicit user actions.)
    const { enqueueAgentRun } = await import('@/lib/agent-runtime/queue');
    await enqueueAgentRun(created.id);
    return { agentRunId: created.id };
  },
});

registerTool({
  name: 'cancel_agent',
  description: 'Cancel an agent run.',
  category: 'system',
  permission: 'agent:cancel',
  costEstimateUsd: 0.00001,
  timeoutMs: 3000,
  inputSchema: z.object({ agentRunId: z.string() }),
  async handler(input) {
    await prisma.agentRun.update({ where: { id: input.agentRunId }, data: { status: 'cancelled' } });
    return { ok: true };
  },
});

registerTool({
  name: 'pause_agent',
  description: 'Pause an agent run.',
  category: 'system',
  permission: 'agent:pause',
  costEstimateUsd: 0.00001,
  timeoutMs: 3000,
  inputSchema: z.object({ agentRunId: z.string() }),
  async handler(input) {
    await prisma.agentRun.update({
      where: { id: input.agentRunId },
      data: { status: 'waiting_approval' },
    });
    return { ok: true };
  },
});

registerTool({
  name: 'resume_agent',
  description: 'Resume a paused agent run.',
  category: 'system',
  permission: 'agent:resume',
  costEstimateUsd: 0.00001,
  timeoutMs: 3000,
  inputSchema: z.object({ agentRunId: z.string() }),
  async handler(input) {
    const { enqueueAgentRun } = await import('@/lib/agent-runtime/queue');
    await prisma.agentRun.update({ where: { id: input.agentRunId }, data: { status: 'queued' } });
    await enqueueAgentRun(input.agentRunId);
    return { ok: true };
  },
});

registerTool({
  name: 'escalate_to_human',
  description: 'Escalate to human reviewer with a note.',
  category: 'system',
  permission: 'agent:read',
  costEstimateUsd: 0.00001,
  timeoutMs: 3000,
  inputSchema: z.object({
    note: z.string(),
    priority: z.enum(['low', 'normal', 'high', 'critical']).default('high'),
  }),
  async handler(input, ctx) {
    if (!ctx.agentRunId) throw new Error('requires agentRunId');
    await prisma.agentEvent.create({
      data: {
        agentRunId: ctx.agentRunId,
        type: 'approval_requested',
        content: `[ESCALATION ${input.priority}] ${input.note}`,
        metadata: { priority: input.priority } as any,
      },
    });
    return { ok: true };
  },
});

registerTool({
  name: 'add_mission_note',
  description: 'Add a note to the current mission.',
  category: 'system',
  permission: 'mission:create',
  costEstimateUsd: 0.00001,
  timeoutMs: 3000,
  inputSchema: z.object({ note: z.string() }),
  async handler(input, ctx) {
    if (!ctx.missionId) throw new Error('requires missionId');
    const m = await prisma.mission.findUnique({ where: { id: ctx.missionId } });
    if (!m) throw new Error('mission not found');
    const meta: any = (m.metadata as any) ?? {};
    meta.notes = [...(meta.notes ?? []), { at: new Date().toISOString(), note: input.note }];
    await prisma.mission.update({ where: { id: ctx.missionId }, data: { metadata: meta } });
    return { ok: true };
  },
});

registerTool({
  name: 'set_agent_budget',
  description: 'Update an agent run budget (USD or tool-call cap).',
  category: 'system',
  permission: 'agent:cancel',
  costEstimateUsd: 0.00001,
  timeoutMs: 3000,
  inputSchema: z.object({
    agentRunId: z.string(),
    maxBudgetUsd: z.number().positive().optional(),
    maxToolCalls: z.number().int().positive().optional(),
  }),
  async handler(input) {
    await prisma.agentRun.update({
      where: { id: input.agentRunId },
      data: {
        ...(input.maxBudgetUsd !== undefined ? { maxBudgetUsd: input.maxBudgetUsd } : {}),
        ...(input.maxToolCalls !== undefined ? { maxToolCalls: input.maxToolCalls } : {}),
      },
    });
    return { ok: true };
  },
});
