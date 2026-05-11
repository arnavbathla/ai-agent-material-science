import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('artifact:read');
  if ('response' in a) return a.response;
  const { id } = await params;
  const artifact = await prisma.artifact.findFirst({
    where: { id, mission: { project: { organizationId: a.session.user.organizationId } } },
    include: {
      mission: { select: { id: true, title: true, project: { select: { id: true, name: true } } } },
      agentRun: { select: { id: true, agentType: true, title: true } },
      approvals: { orderBy: { createdAt: 'desc' }, include: { reviewer: { select: { id: true, name: true } } } },
    },
  });
  if (!artifact) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ artifact });
}
