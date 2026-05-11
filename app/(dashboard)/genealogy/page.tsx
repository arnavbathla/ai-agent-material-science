import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { GenealogyView } from './genealogy-view';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function GenealogyPage() {
  const session = await requireSession();
  const project = await prisma.project.findFirst({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: 'asc' },
  });
  if (!project) {
    return <EmptyState />;
  }
  const [batches, runs, rolls, lots, outcomes] = await Promise.all([
    prisma.materialBatch.findMany({ where: { projectId: project.id } }),
    prisma.processRun.findMany({ where: { projectId: project.id } }),
    prisma.electrodeRoll.findMany({ where: { projectId: project.id } }),
    prisma.cellLot.findMany({ where: { projectId: project.id } }),
    prisma.fieldOutcome.findMany({ where: { projectId: project.id } }),
  ]);
  // Serialize Date -> string
  const data = JSON.parse(JSON.stringify({ project, batches, runs, rolls, lots, outcomes }));
  return <GenealogyView data={data} />;
}

function EmptyState() {
  return (
    <div className="p-6 text-xs text-fg-muted">
      No project found. Run <code>pnpm db:seed</code> to bootstrap demo data.
    </div>
  );
}
