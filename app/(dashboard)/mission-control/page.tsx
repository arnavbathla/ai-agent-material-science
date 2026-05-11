import Link from 'next/link';
import { requireSession } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { StatusPill } from '@/components/mission/status-pill';
import { AgentIcon, agentLabel } from '@/components/mission/agent-icon';
import { LaunchDemoButton } from './launch-demo-button';
import { formatRelativeTime } from '@/lib/utils';
import { Sparkles, Sigma, Activity, Database, FileCheck2 } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function MissionControlPage() {
  const session = await requireSession();

  const [missions, project, openArtifacts] = await Promise.all([
    prisma.mission.findMany({
      where: { project: { organizationId: session.user.organizationId } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        project: { select: { id: true, name: true, productArea: true } },
        agents: { select: { id: true, agentType: true, status: true } },
        artifacts: { select: { id: true, type: true, status: true } },
        _count: { select: { agents: true, artifacts: true } },
      },
    }),
    prisma.project.findFirst({
      where: { organizationId: session.user.organizationId },
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: { materialBatches: true, processRuns: true, electrodeRolls: true, cellLots: true, testResults: true, defectImages: true, fieldOutcomes: true, missions: true },
        },
      },
    }),
    prisma.artifact.findMany({
      where: {
        status: 'ready_for_review',
        mission: { project: { organizationId: session.user.organizationId } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { mission: { select: { id: true, title: true } } },
    }),
  ]);

  const inProgress = missions.filter((m) => m.status === 'running' || m.status === 'draft');
  const ready = missions.filter((m) => m.status === 'waiting_review');
  const done = missions.filter((m) => m.status === 'completed');

  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line bg-bg p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">
              workspace
            </div>
            <h1 className="mt-1 text-base font-medium tracking-tight">Mission Control</h1>
            <p className="mt-1 text-xs text-fg-dim">
              Long-horizon AI agent workspace for materials scale-up.
            </p>
          </div>
          <LaunchDemoButton />
        </div>
        {project && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            <Stat label="Material batches" value={project._count.materialBatches} icon={<Database className="size-3 text-fg-muted" />} />
            <Stat label="Process runs" value={project._count.processRuns} icon={<Activity className="size-3 text-fg-muted" />} />
            <Stat label="Electrode rolls" value={project._count.electrodeRolls} />
            <Stat label="Cell lots" value={project._count.cellLots} />
            <Stat label="Test results" value={project._count.testResults} />
            <Stat label="Defects" value={project._count.defectImages} />
            <Stat label="Field outcomes" value={project._count.fieldOutcomes} />
          </div>
        )}
      </div>

      <div className="grid flex-1 grid-cols-12 gap-3 overflow-hidden p-4">
        <Column title="In progress" hint={`${inProgress.length}`} icon={<Activity className="size-3.5 text-accent-amber" />}>
          {inProgress.length === 0 ? (
            <Empty />
          ) : (
            inProgress.map((m) => <MissionCard key={m.id} mission={m} />)
          )}
        </Column>
        <Column title="Ready for review" hint={`${ready.length}`} icon={<FileCheck2 className="size-3.5 text-accent-blue" />}>
          {ready.length === 0 ? (
            <Empty />
          ) : (
            ready.map((m) => <MissionCard key={m.id} mission={m} />)
          )}
        </Column>
        <Column title="Completed" hint={`${done.length}`} icon={<Sparkles className="size-3.5 text-accent-green" />}>
          {done.length === 0 ? (
            <Empty />
          ) : (
            done.map((m) => <MissionCard key={m.id} mission={m} />)
          )}
        </Column>
        <div className="col-span-3 hidden flex-col gap-2 lg:flex">
          <div className="flex items-baseline justify-between px-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-fg-dim">
              <Sigma className="size-3.5 text-fg-dim" /> Open artifacts
            </div>
            <div className="font-mono text-2xs text-fg-muted">{openArtifacts.length}</div>
          </div>
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 scroll-area-thin">
            {openArtifacts.length === 0 ? (
              <Empty />
            ) : (
              openArtifacts.map((a) => (
                <Link
                  key={a.id}
                  href={`/artifacts/${a.id}`}
                  className="block panel border-line p-2.5 transition-colors hover:bg-bg-panelAlt"
                >
                  <div className="flex items-center justify-between text-2xs uppercase tracking-wide text-fg-muted">
                    <span>{a.type.replace(/_/g, ' ')}</span>
                    <StatusPill status={a.status} withDot={false} />
                  </div>
                  <div className="mt-1 truncate text-xs text-fg">{a.title}</div>
                  <div className="mt-1 truncate text-2xs text-fg-muted">
                    {a.mission.title}
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon?: React.ReactNode }) {
  return (
    <div className="panel border-line bg-bg-panel p-2.5">
      <div className="flex items-center justify-between text-2xs uppercase tracking-wide text-fg-muted">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-1 font-mono text-sm text-fg">{value.toLocaleString()}</div>
    </div>
  );
}

function Column({
  title,
  hint,
  icon,
  children,
}: {
  title: string;
  hint?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="col-span-12 flex h-full min-h-0 flex-col md:col-span-6 lg:col-span-3">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-medium text-fg-dim">
          {icon}
          {title}
        </div>
        {hint && <div className="font-mono text-2xs text-fg-muted">{hint}</div>}
      </div>
      <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 scroll-area-thin">{children}</div>
    </section>
  );
}

function Empty() {
  return (
    <div className="rounded-md border border-dashed border-line bg-bg-panel/50 p-6 text-center text-2xs text-fg-muted">
      Empty.
    </div>
  );
}

function MissionCard({ mission }: { mission: any }) {
  return (
    <Link
      href={`/missions/${mission.id}`}
      className="block panel border-line p-3 transition-colors hover:bg-bg-panelAlt"
    >
      <div className="flex items-center justify-between gap-2 text-2xs uppercase tracking-wide text-fg-muted">
        <span className="truncate">{mission.project.name}</span>
        <StatusPill status={mission.status} />
      </div>
      <div className="mt-1.5 line-clamp-2 text-sm font-medium tracking-tight text-fg">
        {mission.title}
      </div>
      <div className="mt-1 line-clamp-2 text-xs text-fg-dim">{mission.objective}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {mission.agents.map((ag: any) => (
          <span
            key={ag.id}
            title={agentLabel(ag.agentType)}
            className="inline-flex items-center gap-1 rounded border border-line bg-bg px-1 py-0.5 text-2xs text-fg-dim"
          >
            <AgentIcon type={ag.agentType} className="size-3 text-fg-muted" />
            <span className="hidden md:inline">{agentLabel(ag.agentType)}</span>
            <span
              className={`ml-0.5 inline-block h-1.5 w-1.5 rounded-full ${
                ag.status === 'completed'
                  ? 'bg-accent-green'
                  : ag.status === 'running' || ag.status === 'planning'
                    ? 'bg-accent-amber'
                    : ag.status === 'failed' || ag.status === 'cancelled'
                      ? 'bg-accent-red'
                      : ag.status === 'waiting_approval'
                        ? 'bg-accent-blue'
                        : 'bg-fg-muted'
              }`}
            />
          </span>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-2xs text-fg-muted">
        <span>{mission._count.agents} agents · {mission._count.artifacts} artifacts</span>
        <span className="font-mono">{formatRelativeTime(mission.updatedAt)}</span>
      </div>
    </Link>
  );
}
