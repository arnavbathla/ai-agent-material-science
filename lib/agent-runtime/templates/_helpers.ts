import { z } from 'zod';
import type { AgentTemplate } from './types';

export function makeOutputSchema<T extends z.ZodRawShape>(shape: T) {
  return z.object(shape);
}

export const SHARED_SYSTEM_PREFIX = `You are a specialist materials/process engineering agent operating inside the Materials Mission Control workspace.

Operating principles:
- You only act inside the project context provided in the user objective.
- Use tools to gather evidence before making claims.
- Prefer concise, technical, defensible reasoning over speculation.
- All recommendations must be backed by tool outputs already in the conversation.
- When you create an artifact, make it production-ready (clean Markdown, structured JSON, no placeholders).
- When the action you propose is high-risk (production change, MES update, qualification dossier release), call request_approval.
- Never claim certainty you do not have. Use the words "likely", "possible", "uncertain" when warranted.
- Do not invent batch codes, run codes, or test results. Only reference what query_* tools returned.`;

export function defaultTemplateBoilerplate(
  partial: Partial<AgentTemplate> & {
    id: AgentTemplate['id'];
    displayName: AgentTemplate['displayName'];
    shortDescription: AgentTemplate['shortDescription'];
    systemPrompt: AgentTemplate['systemPrompt'];
    buildObjective: AgentTemplate['buildObjective'];
    allowedTools: AgentTemplate['allowedTools'];
    artifactTypes: AgentTemplate['artifactTypes'];
  },
): AgentTemplate {
  return {
    maxRuntimeMs: partial.maxRuntimeMs ?? 4 * 60 * 1000,
    maxToolCalls: partial.maxToolCalls ?? 14,
    defaultBudgetUsd: partial.defaultBudgetUsd ?? 2.5,
    outputSchema: partial.outputSchema ?? z.object({}).passthrough(),
    requiresApproval: partial.requiresApproval ?? false,
    scoreConfidence: partial.scoreConfidence ?? (() => 0.78),
    ...partial,
  };
}
