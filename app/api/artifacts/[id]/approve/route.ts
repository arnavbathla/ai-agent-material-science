import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { publishMissionEvent } from '@/lib/agent-runtime/sse';
import { enqueueAgentRun, enqueueMissionOrchestration } from '@/lib/agent-runtime/queue';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('artifact:approve');
  if ('response' in a) return a.response;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const artifact = await prisma.artifact.findFirst({
    where: { id, mission: { project: { organizationId: a.session.user.organizationId } } },
    include: { approvals: { where: { status: 'pending' } } },
  });
  if (!artifact) return NextResponse.json({ error: 'not found' }, { status: 404 });
  await prisma.$transaction([
    prisma.artifact.update({ where: { id }, data: { status: 'approved' } }),
    ...artifact.approvals.map((ap) =>
      prisma.approval.update({
        where: { id: ap.id },
        data: {
          status: 'approved',
          reviewerId: a.session.user.id,
          decisionNote: body?.note ?? null,
        },
      }),
    ),
  ]);
  // Resume any agent runs that were waiting on these approvals.
  const agentIds = Array.from(
    new Set(
      artifact.approvals
        .map((ap) => ap.requestedByAgentRunId)
        .filter((v): v is string => Boolean(v)),
    ),
  );
  for (const agentRunId of agentIds) {
    const run = await prisma.agentRun.findUnique({ where: { id: agentRunId } });
    if (run && run.status === 'waiting_approval') {
      await prisma.agentRun.update({
        where: { id: agentRunId },
        data: { status: 'completed', completedAt: new Date() },
      });
    }
  }
  await publishMissionEvent(artifact.missionId, {
    type: 'artifact_approved',
    artifactId: id,
    reviewerId: a.session.user.id,
  });
  // Nudge the orchestrator so it can fan out to the synthesizer once everything settles.
  await enqueueMissionOrchestration(artifact.missionId, 'monitor');
  // Touch enqueueAgentRun symbol so future revisions can wire incremental resume here.
  void enqueueAgentRun;
  return NextResponse.json({ ok: true });
}
