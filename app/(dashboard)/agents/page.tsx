import Link from 'next/link';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { StatusPill } from '@/components/mission/status-pill';
import { AgentIcon, agentLabel } from '@/components/mission/agent-icon';
import { formatPct, formatRelativeTime, formatUsd } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function AgentsPage() {
  const session = await requireSession();
  const agents = await prisma.agentRun.findMany({
    where: { mission: { project: { organizationId: session.user.organizationId } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { mission: { select: { id: true, title: true } } },
  });
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">agents</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">Recent agent runs</h1>
      </div>
      <div className="p-4">
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-bg-panel text-2xs uppercase tracking-wide text-fg-muted">
              <tr>
                <th className="px-3 py-2 text-left">Agent</th>
                <th className="px-3 py-2 text-left">Mission</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-right">Tools</th>
                <th className="px-3 py-2 text-right">Budget</th>
                <th className="px-3 py-2 text-right">Confidence</th>
                <th className="px-3 py-2 text-right">Updated</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id} className="border-b border-line/60 last:border-b-0 hover:bg-bg-panel">
                  <td className="px-3 py-2">
                    <Link href={`/agents/${a.id}`} className="flex items-center gap-1.5 text-fg hover:underline">
                      <AgentIcon type={a.agentType} className="size-3.5 text-fg-dim" />
                      {agentLabel(a.agentType)}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-fg-dim">
                    <Link href={`/missions/${a.mission.id}`} className="hover:underline">
                      {a.mission.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-fg-dim">
                    {a.toolCallsUsed}/{a.maxToolCalls}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-fg-dim">
                    {formatUsd(a.budgetUsedUsd)} / {formatUsd(a.maxBudgetUsd)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-fg-dim">
                    {a.confidence != null ? formatPct(a.confidence * 100) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-2xs text-fg-muted">
                    {formatRelativeTime(a.updatedAt)}
                  </td>
                </tr>
              ))}
              {agents.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-12 text-center text-2xs text-fg-muted">
                    No agent runs yet.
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
