import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { DataBrowser } from './data-browser';
import { CSV_TEMPLATES } from '@/lib/csv/templates';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function DataPage() {
  const session = await requireSession();
  const project = await prisma.project.findFirst({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: 'asc' },
  });
  if (!project) {
    return (
      <div className="p-8 text-xs text-fg-dim">
        No project found. Run <code className="font-mono text-fg">pnpm db:seed</code> to bootstrap one.
      </div>
    );
  }
  const [batches, runs, rolls, lots, tests, defects, fields] = await Promise.all([
    prisma.materialBatch.findMany({ where: { projectId: project.id }, orderBy: { receivedAt: 'desc' }, take: 100 }),
    prisma.processRun.findMany({ where: { projectId: project.id }, orderBy: { startedAt: 'desc' }, take: 100 }),
    prisma.electrodeRoll.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.cellLot.findMany({ where: { projectId: project.id }, orderBy: { buildDate: 'desc' }, take: 100 }),
    prisma.testResult.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.defectImage.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.fieldOutcome.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' }, take: 100 }),
  ]);
  const data = JSON.parse(JSON.stringify({ batches, runs, rolls, lots, tests, defects, fields }));
  return (
    <DataBrowser
      project={{ id: project.id, name: project.name }}
      data={data}
      templates={CSV_TEMPLATES}
    />
  );
}
