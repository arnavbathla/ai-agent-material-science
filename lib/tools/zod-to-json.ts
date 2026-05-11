import { z, type ZodTypeAny } from 'zod';

/**
 * Minimal Zod -> JSON Schema converter for the tool registry.
 *
 * We intentionally keep this lightweight (no external dep) because the
 * agent runtime only needs to pass enough schema to the LLM provider
 * for tool calling. Real validation is done by Zod server-side.
 */
export function zodToJsonSchema(schema: ZodTypeAny): Record<string, unknown> {
  return convert(schema);
}

function convert(schema: ZodTypeAny): Record<string, unknown> {
  if (schema instanceof z.ZodString) {
    const checks = (schema as any)._def.checks ?? [];
    const out: any = { type: 'string' };
    for (const c of checks) {
      if (c.kind === 'min') out.minLength = c.value;
      if (c.kind === 'max') out.maxLength = c.value;
      if (c.kind === 'email') out.format = 'email';
      if (c.kind === 'url') out.format = 'uri';
      if (c.kind === 'uuid') out.format = 'uuid';
      if (c.kind === 'regex') out.pattern = c.regex.source;
    }
    if ((schema as any)._def.description) out.description = (schema as any)._def.description;
    return out;
  }
  if (schema instanceof z.ZodNumber) {
    const out: any = { type: 'number' };
    if ((schema as any)._def.description) out.description = (schema as any)._def.description;
    return out;
  }
  if (schema instanceof z.ZodBoolean) {
    return { type: 'boolean' };
  }
  if (schema instanceof z.ZodLiteral) {
    return { const: (schema as any)._def.value };
  }
  if (schema instanceof z.ZodEnum) {
    return { type: 'string', enum: (schema as any)._def.values };
  }
  if (schema instanceof z.ZodArray) {
    return {
      type: 'array',
      items: convert((schema as any)._def.type),
    };
  }
  if (schema instanceof z.ZodObject) {
    const shape = (schema as any).shape as Record<string, ZodTypeAny>;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [k, v] of Object.entries(shape)) {
      properties[k] = convert(v);
      if (!(v as any).isOptional()) required.push(k);
    }
    const out: Record<string, unknown> = {
      type: 'object',
      properties,
      additionalProperties: false,
    };
    if (required.length) (out as any).required = required;
    return out;
  }
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return convert((schema as any)._def.innerType);
  }
  if (schema instanceof z.ZodUnion) {
    return { anyOf: (schema as any)._def.options.map(convert) };
  }
  if (schema instanceof z.ZodRecord) {
    return {
      type: 'object',
      additionalProperties: convert((schema as any)._def.valueType),
    };
  }
  if (schema instanceof z.ZodAny || schema instanceof z.ZodUnknown) {
    return {};
  }
  if (schema instanceof z.ZodDate) {
    return { type: 'string', format: 'date-time' };
  }
  return {};
}
