import { NextResponse } from 'next/server';
import { apiAuth } from '@/lib/auth/server';
import '@/lib/agent-runtime/templates';
import { listTemplates } from '@/lib/agent-runtime/templates/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const a = await apiAuth('settings:read');
  if ('response' in a) return a.response;
  const templates = listTemplates().map((t) => ({
    id: t.id,
    displayName: t.displayName,
    shortDescription: t.shortDescription,
    allowedTools: t.allowedTools,
    artifactTypes: t.artifactTypes,
    maxToolCalls: t.maxToolCalls,
    defaultBudgetUsd: t.defaultBudgetUsd,
    requiresApproval: t.requiresApproval,
  }));
  return NextResponse.json({ templates });
}
