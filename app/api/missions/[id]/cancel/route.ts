import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('mission:cancel');
  if ('response' in a) return a.response;
  const { id } = await params;
  const mission = await prisma.mission.findFirst({
    where: { id, project: { organizationId: a.session.user.organizationId } },
  });
  if (!mission) return NextResponse.json({ error: 'not found' }, { status: 404 });
  await prisma.mission.update({ where: { id }, data: { status: 'cancelled' } });
  await prisma.agentRun.updateMany({
    where: { missionId: id, status: { in: ['queued', 'planning', 'running', 'waiting_approval'] } },
    data: { status: 'cancelled' },
  });
  return NextResponse.json({ ok: true });
}
