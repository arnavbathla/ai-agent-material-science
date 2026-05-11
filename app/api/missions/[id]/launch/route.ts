import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { enqueueMissionOrchestration } from '@/lib/agent-runtime/queue';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('mission:create');
  if ('response' in a) return a.response;
  const { id } = await params;
  const mission = await prisma.mission.findFirst({
    where: { id, project: { organizationId: a.session.user.organizationId } },
  });
  if (!mission) return NextResponse.json({ error: 'not found' }, { status: 404 });
  await prisma.mission.update({ where: { id }, data: { status: 'running' } });
  await enqueueMissionOrchestration(id, 'launch');
  return NextResponse.json({ ok: true });
}
