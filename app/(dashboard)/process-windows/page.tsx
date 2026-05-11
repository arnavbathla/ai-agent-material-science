import Link from 'next/link';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { ProcessWindowMap } from './process-window-map';
import { StatusPill } from '@/components/mission/status-pill';
import { formatRelativeTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function ProcessWindowsPage() {
  const session = await requireSession();
  const project = await prisma.project.findFirst({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: 'asc' },
  });
  if (!project) return null;
  const artifacts = await prisma.artifact.findMany({
    where: {
      type: 'process_window',
      mission: { project: { organizationId: session.user.organizationId } },
    },
    orderBy: { createdAt: 'desc' },
    include: { mission: { select: { id: true, title: true } } },
  });
  const runs = await prisma.processRun.findMany({
    where: { projectId: project.id },
    orderBy: { startedAt: 'asc' },
  });
  const lots = await prisma.cellLot.findMany({ where: { projectId: project.id } });
  const data = JSON.parse(JSON.stringify({ runs, lots }));
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">process windows</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">Operating envelope · Line 2 dry electrode</h1>
        <p className="mt-1 text-xs text-fg-dim">
          Predicted scrap as a function of cumulative shear energy × calender pressure.
        </p>
      </div>
      <div className="grid grid-cols-12 gap-3 p-4">
        <section className="col-span-12 lg:col-span-8 panel border-line bg-bg-panel p-3">
          <div className="mb-2 flex items-baseline justify-between">
            <div className="text-xs font-medium text-fg">Process window map</div>
            <div className="font-mono text-2xs text-fg-muted">15 × 15 simulated grid</div>
          </div>
          <ProcessWindowMap data={data} />
        </section>
        <section className="col-span-12 lg:col-span-4 panel border-line bg-bg-panel p-3">
          <div className="mb-2 text-xs font-medium text-fg">Process window artifacts</div>
          <ul className="space-y-1.5">
            {artifacts.length === 0 && (
              <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                No process window artifacts yet.
              </li>
            )}
            {artifacts.map((a) => (
              <li key={a.id} className="rounded-md border border-line bg-bg p-2.5">
                <Link href={`/artifacts/${a.id}`} className="text-xs font-medium text-fg hover:underline">
                  {a.title}
                </Link>
                <div className="mt-1 flex items-center justify-between">
                  <StatusPill status={a.status} withDot={false} />
                  <span className="font-mono text-2xs text-fg-muted">{formatRelativeTime(a.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
