import type {
  ModelProvider,
  GenerateInput,
  ModelResponse,
  StreamChunk,
  AssistantToolCall,
} from './types';
import type { ZodTypeAny } from 'zod';

const BASE = process.env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com';
const VERSION = '2023-06-01';

function isConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

function toAnthropicMessages(input: GenerateInput) {
  const messages: any[] = [];
  for (const m of input.messages) {
    if (m.role === 'system') continue;
    if (m.role === 'tool') {
      messages.push({
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: m.toolCallId,
            content: m.content,
          },
        ],
      });
      continue;
    }
    if (m.role === 'assistant' && m.toolCalls?.length) {
      messages.push({
        role: 'assistant',
        content: [
          ...(m.content ? [{ type: 'text', text: m.content }] : []),
          ...m.toolCalls.map((c) => ({
            type: 'tool_use',
            id: c.id,
            name: c.toolName,
            input: c.arguments,
          })),
        ],
      });
      continue;
    }
    messages.push({ role: m.role, content: [{ type: 'text', text: m.content }] });
  }
  return messages;
}

export class AnthropicProvider implements ModelProvider {
  id = 'anthropic';
  displayName = 'Anthropic';
  supportsToolCalling = true;
  supportsStreaming = true;
  models = [
    'claude-3-5-haiku-latest',
    'claude-3-5-sonnet-latest',
    'claude-sonnet-4-5',
  ];

  isAvailable(): boolean {
    return isConfigured();
  }

  async generate(model: string, input: GenerateInput): Promise<ModelResponse> {
    if (!isConfigured()) throw new Error('ANTHROPIC_API_KEY not set');
    const body = {
      model,
      system: input.systemPrompt,
      messages: toAnthropicMessages(input),
      max_tokens: input.maxTokens ?? 2048,
      temperature: input.temperature ?? 0.2,
      tools: input.tools?.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parametersSchema,
      })),
      tool_choice:
        input.forceToolName != null
          ? { type: 'tool', name: input.forceToolName }
          : input.toolChoice === 'required'
            ? { type: 'any' }
            : input.toolChoice === 'none'
              ? { type: 'none' }
              : { type: 'auto' },
    };
    const res = await fetch(`${BASE}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': VERSION,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
    const json: any = await res.json();
    const text = (json.content ?? [])
      .filter((p: any) => p.type === 'text')
      .map((p: any) => p.text)
      .join('');
    const toolCalls: AssistantToolCall[] = (json.content ?? [])
      .filter((p: any) => p.type === 'tool_use')
      .map((p: any) => ({ id: p.id, toolName: p.name, arguments: p.input ?? {} }));
    return {
      text,
      toolCalls,
      finishReason: toolCalls.length > 0 ? 'tool_calls' : 'stop',
      usage: {
        inputTokens: json.usage?.input_tokens ?? 0,
        outputTokens: json.usage?.output_tokens ?? 0,
        estimatedCostUsd: estimateAnthropicCost(model, json.usage),
      },
      raw: json,
    };
  }

  async *stream(model: string, input: GenerateInput): AsyncIterable<StreamChunk> {
    // Anthropic streaming is more complex; for brevity we fall back to a
    // single non-streamed call but yield text in chunks to feel live.
    const r = await this.generate(model, input);
    for (const slice of chunkText(r.text)) {
      yield { kind: 'text', text: slice };
    }
    for (const t of r.toolCalls) {
      yield { kind: 'tool_call', toolCall: t };
    }
    yield { kind: 'finish', finish: { reason: r.finishReason, usage: r.usage } };
  }

  async generateObject<T>(model: string, schema: ZodTypeAny, input: GenerateInput): Promise<T> {
    const tool = {
      name: 'return_object',
      description: 'Return a structured object matching the schema.',
      parametersSchema: { type: 'object' },
    };
    const r = await this.generate(model, {
      ...input,
      tools: [tool],
      forceToolName: 'return_object',
    });
    const args = r.toolCalls[0]?.arguments ?? {};
    return schema.parse(args) as T;
  }
}

function* chunkText(text: string, max = 80) {
  for (let i = 0; i < text.length; i += max) yield text.slice(i, i + max);
}

function estimateAnthropicCost(model: string, usage: any) {
  const i = usage?.input_tokens ?? 0;
  const o = usage?.output_tokens ?? 0;
  const rates: Record<string, [number, number]> = {
    'claude-3-5-haiku-latest': [0.000_000_80, 0.000_004_00],
    'claude-3-5-sonnet-latest': [0.000_003_00, 0.000_015_00],
    'claude-sonnet-4-5': [0.000_003_00, 0.000_015_00],
  };
  const [pi, po] = rates[model] ?? [0.000_001, 0.000_005];
  return Number((i * pi + o * po).toFixed(6));
}
