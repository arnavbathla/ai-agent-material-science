import type {
  ModelProvider,
  GenerateInput,
  ModelResponse,
  StreamChunk,
  AssistantToolCall,
} from './types';
import type { ZodTypeAny } from 'zod';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

function isConfigured() {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
}

function toGeminiContents(input: GenerateInput) {
  return input.messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      if (m.role === 'tool') {
        return {
          role: 'function',
          parts: [{ functionResponse: { name: m.name ?? 'tool', response: tryParseJson(m.content) } }],
        };
      }
      if (m.role === 'assistant' && m.toolCalls?.length) {
        return {
          role: 'model',
          parts: [
            ...(m.content ? [{ text: m.content }] : []),
            ...m.toolCalls.map((c) => ({
              functionCall: { name: c.toolName, args: c.arguments },
            })),
          ],
        };
      }
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      };
    });
}

function tryParseJson(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}

export class GeminiProvider implements ModelProvider {
  id = 'gemini';
  displayName = 'Google Gemini';
  supportsToolCalling = true;
  supportsStreaming = true;
  models = ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash'];

  isAvailable(): boolean {
    return isConfigured();
  }

  async generate(model: string, input: GenerateInput): Promise<ModelResponse> {
    if (!isConfigured()) throw new Error('GOOGLE_GENERATIVE_AI_API_KEY not set');
    const url = `${BASE}/models/${model}:generateContent?key=${process.env.GOOGLE_GENERATIVE_AI_API_KEY}`;
    const body: any = {
      systemInstruction: input.systemPrompt
        ? { parts: [{ text: input.systemPrompt }] }
        : undefined,
      contents: toGeminiContents(input),
      generationConfig: {
        temperature: input.temperature ?? 0.2,
        maxOutputTokens: input.maxTokens,
      },
      tools: input.tools && input.tools.length > 0
        ? [
            {
              functionDeclarations: input.tools.map((t) => ({
                name: t.name,
                description: t.description,
                parameters: t.parametersSchema,
              })),
            },
          ]
        : undefined,
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
    const json: any = await res.json();
    const parts = json.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((p: any) => p.text)
      .map((p: any) => p.text)
      .join('');
    const toolCalls: AssistantToolCall[] = parts
      .filter((p: any) => p.functionCall)
      .map((p: any, i: number) => ({
        id: `gem_${i}_${Date.now()}`,
        toolName: p.functionCall.name,
        arguments: p.functionCall.args ?? {},
      }));
    return {
      text,
      toolCalls,
      finishReason: toolCalls.length > 0 ? 'tool_calls' : 'stop',
      usage: {
        inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
        estimatedCostUsd: 0,
      },
      raw: json,
    };
  }

  async *stream(model: string, input: GenerateInput): AsyncIterable<StreamChunk> {
    const r = await this.generate(model, input);
    for (let i = 0; i < r.text.length; i += 80) {
      yield { kind: 'text', text: r.text.slice(i, i + 80) };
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
