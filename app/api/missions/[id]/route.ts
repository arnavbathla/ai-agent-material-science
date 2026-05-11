import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('mission:read');
  if ('response' in a) return a.response;
  const { id } = await params;
  const mission = await prisma.mission.findFirst({
    where: { id, project: { organizationId: a.session.user.organizationId } },
    include: {
      project: true,
      agents: {
        orderBy: { createdAt: 'asc' },
        include: {
          _count: { select: { events: true, toolCalls: true, artifacts: true } },
        },
      },
      artifacts: {
        orderBy: { createdAt: 'asc' },
        include: { approvals: { orderBy: { createdAt: 'desc' }, take: 1 } },
      },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!mission) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ mission });
}
