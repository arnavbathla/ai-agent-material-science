import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('agent:read');
  if ('response' in a) return a.response;
  const { id } = await params;
  const url = new URL(req.url);
  const since = url.searchParams.get('since');
  const events = await prisma.agentEvent.findMany({
    where: {
      agentRunId: id,
      agentRun: { mission: { project: { organizationId: a.session.user.organizationId } } },
      ...(since ? { createdAt: { gt: new Date(since) } } : {}),
    },
    orderBy: { createdAt: 'asc' },
    take: 500,
  });
  return NextResponse.json({ events });
}
