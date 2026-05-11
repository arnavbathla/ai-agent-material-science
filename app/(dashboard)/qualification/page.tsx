import Link from 'next/link';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { StatusPill } from '@/components/mission/status-pill';
import { formatRelativeTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function QualificationPage() {
  const session = await requireSession();
  const dossiers = await prisma.artifact.findMany({
    where: {
      type: 'qualification_dossier',
      mission: { project: { organizationId: session.user.organizationId } },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      mission: { select: { id: true, title: true, project: { select: { name: true } } } },
      approvals: { orderBy: { createdAt: 'desc' }, take: 1 },
      agentRun: { select: { id: true, title: true } },
    },
  });
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">qualification</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">Qualification dossiers</h1>
        <p className="mt-1 text-xs text-fg-dim">
          Review-ready packages produced by the Qualification Agent. Open a dossier to read or export Markdown.
        </p>
      </div>
      <div className="grid grid-cols-12 gap-3 p-4">
        <section className="col-span-12 lg:col-span-8">
          <div className="overflow-hidden rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-bg-panel text-2xs uppercase tracking-wide text-fg-muted">
                <tr>
                  <th className="px-3 py-2 text-left">Dossier</th>
                  <th className="px-3 py-2 text-left">Mission</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-right">Updated</th>
                </tr>
              </thead>
              <tbody>
                {dossiers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-12 text-center text-2xs text-fg-muted">
                      No qualification dossiers yet. Run a mission with the Qualification agent.
                    </td>
                  </tr>
                )}
                {dossiers.map((d) => (
                  <tr key={d.id} className="border-b border-line/60 last:border-b-0 hover:bg-bg-panel">
                    <td className="px-3 py-2">
                      <Link href={`/artifacts/${d.id}`} className="text-fg hover:underline">
                        {d.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-fg-dim">
                      <Link href={`/missions/${d.mission.id}`} className="hover:underline">
                        {d.mission.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      <StatusPill status={d.status} />
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-2xs text-fg-muted">
                      {formatRelativeTime(d.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="col-span-12 lg:col-span-4 panel border-line bg-bg-panel p-3 text-xs">
          <div className="text-2xs uppercase tracking-wide text-fg-muted">How qualification works</div>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-fg-dim">
            <li>Mission Synthesizer collates evidence from all specialist agents.</li>
            <li>Qualification Agent calls <code className="font-mono text-2xs text-fg">build_qualification_dossier</code> to bind artifacts.</li>
            <li>Dossier is sent for human approval. A reviewer can approve, reject, or request revision.</li>
            <li>Approved dossier becomes auditable evidence for ECN/MES change requests.</li>
          </ol>
        </aside>
      </div>
    </div>
  );
}
