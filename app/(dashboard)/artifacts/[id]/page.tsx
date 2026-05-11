import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { ArtifactView } from './artifact-view';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function ArtifactDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const artifact = await prisma.artifact.findFirst({
    where: { id, mission: { project: { organizationId: session.user.organizationId } } },
    include: {
      mission: { select: { id: true, title: true, project: { select: { id: true, name: true } } } },
      agentRun: { select: { id: true, agentType: true, title: true } },
      approvals: { orderBy: { createdAt: 'desc' }, include: { reviewer: { select: { id: true, name: true } } } },
    },
  });
  if (!artifact) notFound();
  const initial = JSON.parse(JSON.stringify(artifact));
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-line p-3">
        <div className="flex items-center gap-2 text-2xs uppercase tracking-wide text-fg-muted">
          <Link href={`/missions/${artifact.missionId}`} className="hover:text-fg">
            mission
          </Link>
          <ChevronRight className="size-3" />
          <Link href={`/missions/${artifact.missionId}`} className="hover:text-fg">
            {artifact.mission.title}
          </Link>
          <ChevronRight className="size-3" />
          <span className="font-mono lowercase">{artifact.id.slice(0, 8)}</span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <ArtifactView
          initial={initial}
          canApprove={['admin', 'reviewer'].includes(session.user.role)}
        />
      </div>
    </div>
  );
}
