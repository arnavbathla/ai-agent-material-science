import type { ToolDefinition } from './types';
import { zodToJsonSchema } from './zod-to-json';
import type { ZodTypeAny } from 'zod';

const tools = new Map<string, ToolDefinition>();

export function registerTool<T extends ZodTypeAny, O>(def: Omit<ToolDefinition<T, O>, 'toJsonSchema'>) {
  const fullDef: ToolDefinition<T, O> = {
    ...def,
    toJsonSchema: () => zodToJsonSchema(def.inputSchema),
  };
  if (tools.has(def.name)) {
    // Idempotent re-register (HMR friendly)
    tools.set(def.name, fullDef as unknown as ToolDefinition);
    return;
  }
  tools.set(def.name, fullDef as unknown as ToolDefinition);
}

export function getTool(name: string): ToolDefinition | undefined {
  return tools.get(name);
}

export function listTools(): ToolDefinition[] {
  return Array.from(tools.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function listToolsByCategory(category: ToolDefinition['category']): ToolDefinition[] {
  return listTools().filter((t) => t.category === category);
}

export function ensureToolsRegistered() {
  // Triggers side-effect imports.
  return tools.size;
}
