import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { publishMissionEvent } from '@/lib/agent-runtime/sse';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('artifact:request_revision');
  if ('response' in a) return a.response;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const artifact = await prisma.artifact.findFirst({
    where: { id, mission: { project: { organizationId: a.session.user.organizationId } } },
    include: { approvals: { where: { status: 'pending' } } },
  });
  if (!artifact) return NextResponse.json({ error: 'not found' }, { status: 404 });
  await prisma.$transaction([
    prisma.artifact.update({ where: { id }, data: { status: 'draft' } }),
    ...artifact.approvals.map((ap) =>
      prisma.approval.update({
        where: { id: ap.id },
        data: {
          status: 'revision_requested',
          reviewerId: a.session.user.id,
          decisionNote: body?.note ?? null,
        },
      }),
    ),
  ]);
  await publishMissionEvent(artifact.missionId, {
    type: 'artifact_revision_requested',
    artifactId: id,
    reviewerId: a.session.user.id,
  });
  return NextResponse.json({ ok: true });
}
