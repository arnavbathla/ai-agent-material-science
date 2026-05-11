import type {
  ModelProvider,
  GenerateInput,
  ModelResponse,
  StreamChunk,
  AssistantToolCall,
  ChatMessage,
} from './types';
import type { ZodTypeAny } from 'zod';

const DEFAULT_BASE = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1';

function isConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

interface OpenAITool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

function toOpenAITools(input: GenerateInput): OpenAITool[] | undefined {
  if (!input.tools || input.tools.length === 0) return undefined;
  return input.tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parametersSchema,
    },
  }));
}

function toOpenAIMessages(input: GenerateInput) {
  const messages: any[] = [];
  if (input.systemPrompt) messages.push({ role: 'system', content: input.systemPrompt });
  for (const m of input.messages) {
    if (m.role === 'tool') {
      messages.push({
        role: 'tool',
        tool_call_id: m.toolCallId,
        name: m.name,
        content: m.content,
      });
    } else if (m.role === 'assistant' && m.toolCalls?.length) {
      messages.push({
        role: 'assistant',
        content: m.content || null,
        tool_calls: m.toolCalls.map((c) => ({
          id: c.id,
          type: 'function',
          function: { name: c.toolName, arguments: JSON.stringify(c.arguments) },
        })),
      });
    } else {
      messages.push({ role: m.role, content: m.content });
    }
  }
  return messages;
}

export class OpenAIProvider implements ModelProvider {
  id = 'openai';
  displayName = 'OpenAI';
  supportsToolCalling = true;
  supportsStreaming = true;
  models = ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'];

  isAvailable(): boolean {
    return isConfigured();
  }

  async generate(model: string, input: GenerateInput): Promise<ModelResponse> {
    if (!isConfigured()) throw new Error('OPENAI_API_KEY not set');
    const res = await fetch(`${DEFAULT_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: toOpenAIMessages(input),
        temperature: input.temperature ?? 0.2,
        max_tokens: input.maxTokens,
        tools: toOpenAITools(input),
        tool_choice:
          input.forceToolName != null
            ? { type: 'function', function: { name: input.forceToolName } }
            : input.toolChoice ?? 'auto',
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
    const json: any = await res.json();
    const choice = json.choices?.[0];
    const message = choice?.message ?? {};
    const toolCalls: AssistantToolCall[] = (message.tool_calls ?? []).map((c: any) => ({
      id: c.id,
      toolName: c.function?.name,
      arguments: safeParseJson(c.function?.arguments),
    }));
    return {
      text: message.content ?? '',
      toolCalls,
      finishReason: choice?.finish_reason ?? 'stop',
      usage: {
        inputTokens: json.usage?.prompt_tokens ?? 0,
        outputTokens: json.usage?.completion_tokens ?? 0,
        estimatedCostUsd: estimateOpenAiCost(model, json.usage),
      },
      raw: json,
    };
  }

  async *stream(model: string, input: GenerateInput): AsyncIterable<StreamChunk> {
    if (!isConfigured()) throw new Error('OPENAI_API_KEY not set');
    const res = await fetch(`${DEFAULT_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: toOpenAIMessages(input),
        temperature: input.temperature ?? 0.2,
        max_tokens: input.maxTokens,
        tools: toOpenAITools(input),
        tool_choice:
          input.forceToolName != null
            ? { type: 'function', function: { name: input.forceToolName } }
            : input.toolChoice ?? 'auto',
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
    if (!res.body) throw new Error('OpenAI returned no body');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const toolBuf = new Map<number, { id: string; name: string; argsBuf: string }>();
    let finishReason: any = 'stop';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const l = line.trim();
        if (!l.startsWith('data:')) continue;
        const data = l.slice(5).trim();
        if (data === '[DONE]') continue;
        let json: any;
        try {
          json = JSON.parse(data);
        } catch {
          continue;
        }
        const delta = json.choices?.[0]?.delta;
        if (!delta) continue;
        if (delta.content) yield { kind: 'text', text: delta.content };
        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index ?? 0;
            const existing = toolBuf.get(idx) ?? {
              id: tc.id ?? '',
              name: tc.function?.name ?? '',
              argsBuf: '',
            };
            existing.id = tc.id ?? existing.id;
            existing.name = tc.function?.name ?? existing.name;
            existing.argsBuf += tc.function?.arguments ?? '';
            toolBuf.set(idx, existing);
          }
        }
        if (json.choices?.[0]?.finish_reason) finishReason = json.choices[0].finish_reason;
      }
    }

    for (const [, t] of toolBuf) {
      yield {
        kind: 'tool_call',
        toolCall: { id: t.id, toolName: t.name, arguments: safeParseJson(t.argsBuf) },
      };
    }
    yield {
      kind: 'finish',
      finish: { reason: finishReason },
    };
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

function safeParseJson(s: any): any {
  if (typeof s !== 'string') return s ?? {};
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

function estimateOpenAiCost(model: string, usage: any): number {
  const input = usage?.prompt_tokens ?? 0;
  const output = usage?.completion_tokens ?? 0;
  // Rough public per-token rates; intentionally conservative.
  const rates: Record<string, [number, number]> = {
    'gpt-4o-mini': [0.000_000_15, 0.000_000_60],
    'gpt-4o': [0.000_002_50, 0.000_010_00],
    'gpt-4.1-mini': [0.000_000_40, 0.000_001_60],
    'gpt-4.1': [0.000_002_00, 0.000_008_00],
  };
  const [pIn, pOut] = rates[model] ?? [0.000_001, 0.000_002];
  return Number((input * pIn + output * pOut).toFixed(6));
}
