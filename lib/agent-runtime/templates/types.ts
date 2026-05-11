import type { AgentTemplateId } from '@prisma/client';
import type { ZodTypeAny } from 'zod';

export interface AgentTemplate {
  id: AgentTemplateId;
  displayName: string;
  shortDescription: string;
  systemPrompt: string;
  buildObjective(missionObjective: string, projectName: string): string;
  allowedTools: string[];
  maxRuntimeMs: number;
  maxToolCalls: number;
  defaultBudgetUsd: number;
  outputSchema: ZodTypeAny;
  artifactTypes: string[];
  requiresApproval: boolean;
  scoreConfidence(toolResults: Record<string, unknown>[]): number;
}
