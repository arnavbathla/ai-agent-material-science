import type { AgentTemplateId } from '@prisma/client';
import type { AgentTemplate } from './types';

const templates = new Map<AgentTemplateId, AgentTemplate>();

export function registerTemplate(t: AgentTemplate) {
  templates.set(t.id, t);
}

export function getTemplate(id: AgentTemplateId): AgentTemplate {
  const t = templates.get(id);
  if (!t) throw new Error(`unknown agent template ${id}`);
  return t;
}

export function listTemplates(): AgentTemplate[] {
  return Array.from(templates.values());
}

export function ensureTemplatesRegistered() {
  return templates.size;
}
