import type { z, ZodTypeAny } from 'zod';
import type { Permission } from '@/lib/permissions';

export interface ToolContext {
  organizationId: string;
  projectId?: string;
  missionId?: string;
  agentRunId?: string;
  userId?: string;
}

export interface ToolDefinition<TIn extends ZodTypeAny = ZodTypeAny, TOut = unknown> {
  name: string;
  description: string;
  category: 'data' | 'analysis' | 'artifact' | 'system';
  permission: Permission;
  costEstimateUsd: number;
  timeoutMs: number;
  inputSchema: TIn;
  /** JSON-Schema'd version of the input schema for the LLM. */
  toJsonSchema(): Record<string, unknown>;
  handler(input: z.infer<TIn>, ctx: ToolContext): Promise<TOut>;
  /** Optional flag — if true, every invocation is also recorded as audit_log. */
  audit?: boolean;
  /** Optional list of side-effects this tool may produce. */
  sideEffects?: string[];
}
