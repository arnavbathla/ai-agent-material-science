import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { WarRoomView } from './war-room-view';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function YieldWarRoomPage() {
  const session = await requireSession();
  const project = await prisma.project.findFirst({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: 'asc' },
  });
  if (!project) return null;
  const [lots, defects, runs, batches, outcomes] = await Promise.all([
    prisma.cellLot.findMany({ where: { projectId: project.id }, orderBy: { buildDate: 'asc' } }),
    prisma.defectImage.findMany({ where: { projectId: project.id } }),
    prisma.processRun.findMany({ where: { projectId: project.id }, orderBy: { startedAt: 'asc' } }),
    prisma.materialBatch.findMany({ where: { projectId: project.id } }),
    prisma.fieldOutcome.findMany({ where: { projectId: project.id } }),
  ]);
  const data = JSON.parse(JSON.stringify({ project, lots, defects, runs, batches, outcomes }));
  return <WarRoomView data={data} />;
}
