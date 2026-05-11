import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { AgentDetail } from './agent-detail';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function AgentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const agent = await prisma.agentRun.findFirst({
    where: { id, mission: { project: { organizationId: session.user.organizationId } } },
    include: {
      mission: { include: { project: { select: { id: true, name: true } } } },
      events: { orderBy: { createdAt: 'asc' }, take: 200 },
      toolCalls: { orderBy: { createdAt: 'asc' }, take: 200 },
      artifacts: true,
    },
  });
  if (!agent) notFound();
  const initial = JSON.parse(JSON.stringify(agent));
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-line p-3">
        <div className="flex items-center gap-2 text-2xs uppercase tracking-wide text-fg-muted">
          <Link href={`/missions/${agent.missionId}`} className="hover:text-fg">
            mission
          </Link>
          <ChevronRight className="size-3" />
          <span className="font-mono lowercase">{agent.id.slice(0, 8)}</span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <AgentDetail initial={initial} />
      </div>
    </div>
  );
}
