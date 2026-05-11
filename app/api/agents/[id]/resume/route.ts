import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { enqueueAgentRun } from '@/lib/agent-runtime/queue';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('agent:resume');
  if ('response' in a) return a.response;
  const { id } = await params;
  await prisma.agentRun.update({ where: { id }, data: { status: 'queued' } });
  await enqueueAgentRun(id, { resume: true });
  return NextResponse.json({ ok: true });
}
