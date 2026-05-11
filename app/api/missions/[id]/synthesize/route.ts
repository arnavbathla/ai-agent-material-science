import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { enqueueAgentRun } from '@/lib/agent-runtime/queue';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('mission:create');
  if ('response' in a) return a.response;
  const { id } = await params;
  const mission = await prisma.mission.findFirst({
    where: { id, project: { organizationId: a.session.user.organizationId } },
    include: { agents: true },
  });
  if (!mission) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const existing = mission.agents.find((a) => a.agentType === 'mission_synthesizer');
  if (existing) return NextResponse.json({ ok: true, agentRunId: existing.id });
  const created = await prisma.agentRun.create({
    data: {
      missionId: id,
      agentType: 'mission_synthesizer',
      title: 'Mission Synthesizer',
      objective: 'Synthesize the mission into a single summary.',
    },
  });
  await enqueueAgentRun(created.id);
  return NextResponse.json({ ok: true, agentRunId: created.id });
}
