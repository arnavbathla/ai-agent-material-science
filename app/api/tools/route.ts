import { apiAuth } from '@/lib/auth/server';
import { listTools } from '@/lib/tools';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const a = await apiAuth('settings:read');
  if ('response' in a) return a.response;
  const tools = listTools().map((t) => ({
    name: t.name,
    description: t.description,
    category: t.category,
    permission: t.permission,
    costEstimateUsd: t.costEstimateUsd,
    timeoutMs: t.timeoutMs,
    schema: t.toJsonSchema(),
  }));
  return NextResponse.json({ tools });
}
