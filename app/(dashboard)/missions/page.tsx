import Link from 'next/link';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { StatusPill } from '@/components/mission/status-pill';
import { formatRelativeTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function MissionsPage() {
  const session = await requireSession();
  const missions = await prisma.mission.findMany({
    where: { project: { organizationId: session.user.organizationId } },
    orderBy: { createdAt: 'desc' },
    include: {
      project: { select: { name: true } },
      _count: { select: { agents: true, artifacts: true } },
    },
  });
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">missions</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">All missions</h1>
      </div>
      <div className="p-4">
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-bg-panel text-2xs uppercase tracking-wide text-fg-muted">
              <tr>
                <th className="px-3 py-2 text-left">Mission</th>
                <th className="px-3 py-2 text-left">Project</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-right">Agents</th>
                <th className="px-3 py-2 text-right">Artifacts</th>
                <th className="px-3 py-2 text-right">Updated</th>
              </tr>
            </thead>
            <tbody>
              {missions.map((m) => (
                <tr key={m.id} className="border-b border-line/60 last:border-b-0 hover:bg-bg-panel">
                  <td className="px-3 py-2">
                    <Link href={`/missions/${m.id}`} className="text-fg hover:underline">
                      {m.title}
                    </Link>
                    <div className="line-clamp-1 text-2xs text-fg-muted">{m.objective}</div>
                  </td>
                  <td className="px-3 py-2 text-fg-dim">{m.project.name}</td>
                  <td className="px-3 py-2">
                    <StatusPill status={m.status} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-fg-dim">
                    {m._count.agents}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-fg-dim">
                    {m._count.artifacts}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-2xs text-fg-muted">
                    {formatRelativeTime(m.updatedAt)}
                  </td>
                </tr>
              ))}
              {missions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-2xs text-fg-muted">
                    No missions yet. Launch the demo mission from Mission Control.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
