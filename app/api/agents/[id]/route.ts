import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('agent:read');
  if ('response' in a) return a.response;
  const { id } = await params;
  const agent = await prisma.agentRun.findFirst({
    where: { id, mission: { project: { organizationId: a.session.user.organizationId } } },
    include: {
      mission: { include: { project: { select: { id: true, name: true } } } },
      events: { orderBy: { createdAt: 'asc' }, take: 200 },
      toolCalls: { orderBy: { createdAt: 'asc' }, take: 200 },
      artifacts: true,
    },
  });
  if (!agent) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ agent });
}
