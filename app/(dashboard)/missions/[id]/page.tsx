import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { MissionWorkspace } from './mission-workspace';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function MissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const mission = await prisma.mission.findFirst({
    where: { id, project: { organizationId: session.user.organizationId } },
    include: {
      project: true,
      agents: {
        orderBy: { createdAt: 'asc' },
        include: { _count: { select: { events: true, toolCalls: true, artifacts: true } } },
      },
      artifacts: {
        orderBy: { createdAt: 'asc' },
        include: { approvals: { orderBy: { createdAt: 'desc' }, take: 1 } },
      },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!mission) notFound();
  // serialize Date -> string for client
  const initial = JSON.parse(JSON.stringify(mission));
  return <MissionWorkspace initial={initial} canApprove={['admin', 'reviewer'].includes(session.user.role)} />;
}
