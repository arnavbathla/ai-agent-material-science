/**
 * LocalMockProvider — runs the full demo end-to-end through the same agent
 * runtime + tool registry, with zero external API keys required.
 *
 * The provider is dumb on purpose: each agent template registers a "script"
 * (a deterministic plan of tool calls + assistant text) keyed off the agent
 * template id passed in `meta.agentType`. The runtime calls .stream(...) and
 * the script is replayed step-by-step, with realistic per-step latency, so the
 * UI streaming feels live.
 *
 * This is NOT faked at the UI layer: real ToolCall + AgentEvent rows are
 * persisted exactly as if a real LLM had returned the same tool calls.
 */

import { z, type ZodTypeAny } from 'zod';
import type {
  ModelProvider,
  GenerateInput,
  ModelResponse,
  StreamChunk,
  AssistantToolCall,
} from './types';

type Step =
  | { kind: 'text'; text: string }
  | { kind: 'tool'; toolName: string; arguments: Record<string, unknown> };

export interface MockScriptContext {
  /** Final assistant text after all tool calls are done. */
  finalText: string;
  /** Ordered list of mixed text/tool steps to replay. */
  steps: Step[];
  /** Optional structured object the agent ultimately returns. */
  finalObject?: unknown;
}

type ScriptBuilder = (input: GenerateInput) => MockScriptContext;

const scripts = new Map<string, ScriptBuilder>();

export function registerMockScript(agentType: string, builder: ScriptBuilder) {
  scripts.set(agentType, builder);
}

export function hasMockScript(agentType: string): boolean {
  return scripts.has(agentType);
}

const SIMULATE_LATENCY = process.env.MOCK_PROVIDER_SIMULATE_LATENCY !== 'false';
const STEP_LATENCY_MS = SIMULATE_LATENCY ? 220 : 0;
const TEXT_CHUNK_LATENCY_MS = SIMULATE_LATENCY ? 35 : 0;

function sleep(ms: number) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((r) => setTimeout(r, ms));
}

function* chunkText(text: string, maxLen = 80) {
  let i = 0;
  while (i < text.length) {
    const end = Math.min(i + maxLen, text.length);
    yield text.slice(i, end);
    i = end;
  }
}

let nextToolCallId = 0;
function makeToolCallId(): string {
  nextToolCallId += 1;
  return `tc_mock_${nextToolCallId}_${Date.now().toString(36)}`;
}

function buildContext(input: GenerateInput): MockScriptContext {
  const agentType = (input.meta?.agentType as string) ?? 'default';
  const builder = scripts.get(agentType);
  if (!builder) {
    return {
      finalText:
        'No script registered for this agent type. The LocalMockProvider replied with a default acknowledgement.',
      steps: [{ kind: 'text', text: 'Acknowledged.' }],
    };
  }
  return builder(input);
}

export class LocalMockProvider implements ModelProvider {
  id = 'local-mock';
  displayName = 'Local Mock (deterministic)';
  supportsToolCalling = true;
  supportsStreaming = true;
  models = ['mock-materials-1'];

  isAvailable(): boolean {
    return true;
  }

  async generate(_model: string, input: GenerateInput): Promise<ModelResponse> {
    const ctx = buildContext(input);
    const toolCalls: AssistantToolCall[] = ctx.steps
      .filter((s): s is Extract<Step, { kind: 'tool' }> => s.kind === 'tool')
      .map((s) => ({ id: makeToolCallId(), toolName: s.toolName, arguments: s.arguments }));
    const text = ctx.steps
      .filter((s): s is Extract<Step, { kind: 'text' }> => s.kind === 'text')
      .map((s) => s.text)
      .join('\n\n');
    const inputTokens = JSON.stringify(input.messages).length / 4;
    const outputTokens = (text.length + JSON.stringify(toolCalls).length) / 4;
    return {
      text: text || ctx.finalText,
      toolCalls,
      finishReason: toolCalls.length > 0 ? 'tool_calls' : 'stop',
      usage: {
        inputTokens: Math.ceil(inputTokens),
        outputTokens: Math.ceil(outputTokens),
        estimatedCostUsd: Number(((inputTokens + outputTokens) * 0.000_002).toFixed(6)),
      },
    };
  }

  async *stream(_model: string, input: GenerateInput): AsyncIterable<StreamChunk> {
    const ctx = buildContext(input);
    let textOut = '';
    let toolCount = 0;
    for (const step of ctx.steps) {
      await sleep(STEP_LATENCY_MS);
      if (step.kind === 'text') {
        for (const slice of chunkText(step.text)) {
          textOut += slice;
          yield { kind: 'text', text: slice };
          await sleep(TEXT_CHUNK_LATENCY_MS);
        }
        textOut += '\n';
        yield { kind: 'text', text: '\n' };
      } else {
        toolCount += 1;
        yield {
          kind: 'tool_call',
          toolCall: {
            id: makeToolCallId(),
            toolName: step.toolName,
            arguments: step.arguments,
          },
        };
      }
    }
    const inputTokens = Math.ceil(JSON.stringify(input.messages).length / 4);
    const outputTokens = Math.ceil((textOut.length + toolCount * 64) / 4);
    yield {
      kind: 'finish',
      finish: {
        reason: toolCount > 0 ? 'tool_calls' : 'stop',
        usage: {
          inputTokens,
          outputTokens,
          estimatedCostUsd: Number(((inputTokens + outputTokens) * 0.000_002).toFixed(6)),
        },
      },
    };
  }

  async generateObject<T>(
    _model: string,
    schema: ZodTypeAny,
    input: GenerateInput,
  ): Promise<T> {
    const ctx = buildContext(input);
    const candidate = ctx.finalObject ?? {};
    return schema.parse(candidate) as T;
  }
}

// Helper for callers that want to assert the mock provider is fully wired.
export function _internalMockState() {
  return { registeredScripts: Array.from(scripts.keys()) };
}

export const _mockSchemaForRequiredObject = z.unknown;
