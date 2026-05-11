/**
 * Model provider abstraction.
 *
 * All providers normalize tool calling into a single shape so the agent runtime
 * does not care which model is on the other end.
 */

import type { ZodTypeAny } from 'zod';

export type Role = 'system' | 'user' | 'assistant' | 'tool';

export interface ChatMessage {
  role: Role;
  content: string;
  toolCallId?: string; // role=tool only
  toolCalls?: AssistantToolCall[]; // role=assistant only
  name?: string; // tool name for role=tool
}

export interface AssistantToolCall {
  id: string;
  toolName: string;
  arguments: Record<string, unknown>;
}

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema (we'll also keep a Zod copy server-side for validation). */
  parametersSchema: Record<string, unknown>;
}

export interface GenerateInput {
  systemPrompt?: string;
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  /** When provided, force exactly this tool call (for structured output). */
  forceToolName?: string;
  /** "auto" | "none" | "required" */
  toolChoice?: 'auto' | 'none' | 'required';
  temperature?: number;
  maxTokens?: number;
  /** Free-form context the mock provider uses; ignored by real providers. */
  meta?: Record<string, unknown>;
}

export type ChunkKind = 'text' | 'tool_call' | 'finish';

export interface StreamChunk {
  kind: ChunkKind;
  text?: string;
  toolCall?: AssistantToolCall;
  finish?: {
    reason: 'stop' | 'tool_calls' | 'length' | 'error';
    usage?: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
  };
}

export interface ModelResponse {
  text: string;
  toolCalls: AssistantToolCall[];
  finishReason: 'stop' | 'tool_calls' | 'length' | 'error';
  usage: { inputTokens: number; outputTokens: number; estimatedCostUsd: number };
  raw?: unknown;
}

export interface ModelProvider {
  id: string;
  displayName: string;
  supportsToolCalling: boolean;
  supportsStreaming: boolean;
  models: string[];
  /** Quick health check; "true" means provider is configured + reachable enough to use. */
  isAvailable(): Promise<boolean> | boolean;
  generate(model: string, input: GenerateInput): Promise<ModelResponse>;
  stream(model: string, input: GenerateInput): AsyncIterable<StreamChunk>;
  generateObject<T = unknown>(
    model: string,
    schema: ZodTypeAny,
    input: GenerateInput,
  ): Promise<T>;
}
