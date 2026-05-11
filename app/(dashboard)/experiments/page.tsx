import Link from 'next/link';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { StatusPill } from '@/components/mission/status-pill';
import { formatRelativeTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function ExperimentsPage() {
  const session = await requireSession();
  const experiments = await prisma.artifact.findMany({
    where: {
      type: 'experiment_plan',
      mission: { project: { organizationId: session.user.organizationId } },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      mission: { select: { id: true, title: true } },
      approvals: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  const labWorkInstructions = await prisma.artifact.findMany({
    where: {
      type: 'lab_work_instruction',
      mission: { project: { organizationId: session.user.organizationId } },
    },
    orderBy: { createdAt: 'desc' },
    include: { mission: { select: { id: true, title: true } } },
  });
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">experiments</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">Experiment queue</h1>
        <p className="mt-1 text-xs text-fg-dim">
          Designed by Next-Best-Experiment Agents. Approve, schedule, and track lab work instructions.
        </p>
      </div>
      <div className="grid grid-cols-12 gap-3 p-4">
        <section className="col-span-12 lg:col-span-7">
          <div className="mb-2 text-xs font-medium text-fg-dim">Experiment plans</div>
          <div className="overflow-hidden rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-bg-panel text-2xs uppercase tracking-wide text-fg-muted">
                <tr>
                  <th className="px-3 py-2 text-left">Title</th>
                  <th className="px-3 py-2 text-left">Mission</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-right">Cells</th>
                  <th className="px-3 py-2 text-right">Cost</th>
                  <th className="px-3 py-2 text-right">Updated</th>
                </tr>
              </thead>
              <tbody>
                {experiments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-12 text-center text-2xs text-fg-muted">
                      No experiment plans yet.
                    </td>
                  </tr>
                )}
                {experiments.map((e) => (
                  <tr key={e.id} className="border-b border-line/60 last:border-b-0 hover:bg-bg-panel">
                    <td className="px-3 py-2">
                      <Link href={`/artifacts/${e.id}`} className="text-fg hover:underline">
                        {e.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-fg-dim">
                      <Link href={`/missions/${e.mission.id}`} className="hover:underline">
                        {e.mission.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      <StatusPill status={e.status} />
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs">
                      {(e.contentJson as any)?.cells ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs">
                      {(e.contentJson as any)?.costUsd ? `$${((e.contentJson as any).costUsd).toLocaleString()}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-2xs text-fg-muted">
                      {formatRelativeTime(e.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="col-span-12 lg:col-span-5">
          <div className="mb-2 text-xs font-medium text-fg-dim">Lab work instructions</div>
          <ul className="space-y-1.5">
            {labWorkInstructions.length === 0 && (
              <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                None yet.
              </li>
            )}
            {labWorkInstructions.map((l) => (
              <li key={l.id} className="rounded-md border border-line bg-bg-panel p-2.5">
                <div className="flex items-center justify-between">
                  <Link href={`/artifacts/${l.id}`} className="text-xs font-medium text-fg hover:underline">
                    {l.title}
                  </Link>
                  <StatusPill status={l.status} withDot={false} />
                </div>
                <div className="mt-1 line-clamp-2 text-2xs text-fg-dim">{(l.contentJson as any)?.objective}</div>
                <div className="mt-1 text-2xs text-fg-muted">{formatRelativeTime(l.createdAt)}</div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
