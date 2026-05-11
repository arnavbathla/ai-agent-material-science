'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  Activity,
  Beaker,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';

const SimpleMarkdown = dynamic(() => import('@/components/artifacts/markdown'), { ssr: false });
import { useSse } from '@/lib/hooks/use-sse';
import { StatusPill } from '@/components/mission/status-pill';
import { AgentIcon, agentLabel, artifactTypeLabel } from '@/components/mission/agent-icon';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDuration, formatPct, formatRelativeTime, formatUsd } from '@/lib/utils';
import { toast } from 'sonner';

type Mission = any;
type Agent = any;
type Artifact = any;

interface ToolCallEvent {
  id: string;
  toolName: string;
  status: 'pending' | 'completed' | 'failed';
  durationMs?: number;
  input?: any;
  output?: any;
  createdAt: string;
}

export function MissionWorkspace({ initial, canApprove }: { initial: Mission; canApprove: boolean }) {
  const router = useRouter();
  const [mission, setMission] = useState<Mission>(initial);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(initial.agents[0]?.id ?? null);
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(initial.artifacts[0]?.id ?? null);
  const [streamLog, setStreamLog] = useState<{ at: string; agentRunId?: string; type: string; data: any }[]>([]);

  // Poll the mission summary every 2s to refresh status, agent counts, etc.
  useEffect(() => {
    const interval = setInterval(async () => {
      const res = await fetch(`/api/missions/${initial.id}`);
      if (res.ok) {
        const json = await res.json();
        setMission(json.mission);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [initial.id]);

  // SSE for live mission events
  useSse(`/api/missions/${initial.id}/stream`, (data) => {
    setStreamLog((s) => [
      ...s.slice(-99),
      { at: data.at, agentRunId: data.agentRunId, type: data.type, data },
    ]);
  });

  // Auto-select first ready_for_review artifact when one appears
  useEffect(() => {
    if (!selectedArtifactId && mission.artifacts.length > 0) {
      setSelectedArtifactId(mission.artifacts[0].id);
    }
  }, [mission.artifacts, selectedArtifactId]);

  const selectedAgent: Agent | undefined = mission.agents.find((a: Agent) => a.id === selectedAgentId);
  const selectedArtifact: Artifact | undefined = mission.artifacts.find((a: Artifact) => a.id === selectedArtifactId);

  // Bucket agents by status for the kanban
  const buckets = useMemo(() => {
    const b: Record<string, Agent[]> = { running: [], waiting: [], completed: [], queued: [] };
    for (const a of mission.agents) {
      if (a.status === 'running' || a.status === 'planning') b.running.push(a);
      else if (a.status === 'waiting_approval') b.waiting.push(a);
      else if (a.status === 'completed') b.completed.push(a);
      else b.queued.push(a);
    }
    return b;
  }, [mission.agents]);

  const synthArtifact = mission.artifacts.find((a: Artifact) => a.type === 'mission_synthesis');

  return (
    <div className="grid h-full grid-cols-12 grid-rows-[auto,1fr] overflow-hidden">
      {/* Mission header */}
      <div className="col-span-12 border-b border-line bg-bg p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-2xs uppercase tracking-wide text-fg-muted">
              <Link href="/mission-control" className="hover:text-fg">
                mission-control
              </Link>
              <ChevronRight className="size-3" />
              <Link href={`/missions`} className="hover:text-fg">
                missions
              </Link>
              <ChevronRight className="size-3" />
              <span className="font-mono lowercase">{mission.id.slice(0, 8)}</span>
            </div>
            <h1 className="mt-1 truncate text-base font-medium tracking-tight">{mission.title}</h1>
            <p className="mt-0.5 line-clamp-2 max-w-3xl text-xs text-fg-dim">{mission.objective}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill status={mission.status} />
            {mission.status === 'running' && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={async () => {
                  const r = await fetch(`/api/missions/${mission.id}/cancel`, { method: 'POST' });
                  if (r.ok) toast('Mission cancelled');
                  router.refresh();
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
        {synthArtifact && (
          <div className="mt-3 rounded-md border border-accent-blue/40 bg-accent-blue/5 p-2.5">
            <div className="flex items-center gap-2 text-2xs uppercase tracking-wide text-accent-blue">
              <Sparkles className="size-3.5" />
              Mission synthesis ready
            </div>
            <div className="mt-1 line-clamp-2 text-xs text-fg-dim">
              {synthArtifact.title}
            </div>
            <div className="mt-2">
              <Button asChild variant="outline" size="sm" className="text-xs">
                <Link href={`/artifacts/${synthArtifact.id}`}>Open synthesis</Link>
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Main 3-pane workspace */}
      <div className="col-span-12 grid grid-cols-12 gap-3 overflow-hidden p-3">
        {/* Left: agent kanban */}
        <section className="col-span-3 flex h-full min-h-0 flex-col gap-2 overflow-hidden">
          <KanbanBucket title="In progress" hint={buckets.running.length} icon={<Activity className="size-3.5 text-accent-amber" />}>
            {buckets.running.length === 0 ? <Empty /> : buckets.running.map((a) => (
              <AgentCard key={a.id} agent={a} selected={selectedAgentId === a.id} onClick={() => setSelectedAgentId(a.id)} />
            ))}
          </KanbanBucket>
          <KanbanBucket title="Waiting approval" hint={buckets.waiting.length} icon={<Clock className="size-3.5 text-accent-blue" />}>
            {buckets.waiting.length === 0 ? <Empty /> : buckets.waiting.map((a) => (
              <AgentCard key={a.id} agent={a} selected={selectedAgentId === a.id} onClick={() => setSelectedAgentId(a.id)} />
            ))}
          </KanbanBucket>
          <KanbanBucket title="Completed" hint={buckets.completed.length} icon={<CheckCircle2 className="size-3.5 text-accent-green" />}>
            {buckets.completed.length === 0 ? <Empty /> : buckets.completed.map((a) => (
              <AgentCard key={a.id} agent={a} selected={selectedAgentId === a.id} onClick={() => setSelectedAgentId(a.id)} />
            ))}
          </KanbanBucket>
          {buckets.queued.length > 0 && (
            <KanbanBucket title="Queued" hint={buckets.queued.length} icon={<Loader2 className="size-3.5 text-fg-muted" />}>
              {buckets.queued.map((a) => (
                <AgentCard key={a.id} agent={a} selected={selectedAgentId === a.id} onClick={() => setSelectedAgentId(a.id)} />
              ))}
            </KanbanBucket>
          )}
        </section>

        {/* Center: selected agent detail with live event stream */}
        <section className="col-span-5 flex h-full min-h-0 flex-col panel border-line bg-bg-panel">
          {selectedAgent ? (
            <AgentInspector
              agent={selectedAgent}
              missionId={mission.id}
              streamLog={streamLog.filter((e) => !e.agentRunId || e.agentRunId === selectedAgent.id)}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center text-2xs text-fg-muted">
              Select an agent.
            </div>
          )}
        </section>

        {/* Right: artifact preview */}
        <section className="col-span-4 flex h-full min-h-0 flex-col panel border-line bg-bg-panel">
          {selectedArtifact ? (
            <ArtifactPreview
              artifact={selectedArtifact}
              canApprove={canApprove}
              artifacts={mission.artifacts}
              onSelect={(id) => setSelectedArtifactId(id)}
              onAfterDecision={() => router.refresh()}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center text-2xs text-fg-muted">
              Artifacts will appear here as agents finish.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KanbanBucket({
  title,
  hint,
  icon,
  children,
}: {
  title: string;
  hint?: number;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-col panel border-line bg-bg-panel">
      <div className="flex items-baseline justify-between border-b border-line px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-fg-dim">
          {icon}
          {title}
        </div>
        {hint !== undefined && <div className="font-mono text-2xs text-fg-muted">{hint}</div>}
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-1.5 scroll-area-thin">{children}</div>
    </div>
  );
}

function Empty() {
  return <div className="rounded-md border border-dashed border-line/60 px-2 py-3 text-center text-2xs text-fg-muted">Empty</div>;
}

function AgentCard({ agent, selected, onClick }: { agent: Agent; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`block w-full rounded-md border px-2 py-1.5 text-left text-xs transition-colors ${
        selected ? 'border-fg/40 bg-bg-panelAlt' : 'border-line bg-bg-panel hover:bg-bg-panelAlt'
      }`}
    >
      <div className="flex items-center gap-1.5 text-fg">
        <AgentIcon type={agent.agentType} className="size-3.5 text-fg-dim" />
        <span className="truncate font-medium">{agentLabel(agent.agentType)}</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-2xs text-fg-muted">
        <StatusPill status={agent.status} />
        <span className="font-mono">
          {agent._count.toolCalls}t · {agent._count.artifacts}a
        </span>
      </div>
    </button>
  );
}

function AgentInspector({
  agent,
  missionId,
  streamLog,
}: {
  agent: Agent;
  missionId: string;
  streamLog: { at: string; agentRunId?: string; type: string; data: any }[];
}) {
  const [events, setEvents] = useState<any[]>([]);
  const [toolCalls, setToolCalls] = useState<any[]>([]);

  // Refresh agent details
  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      const r = await fetch(`/api/agents/${agent.id}`);
      if (!r.ok) return;
      const json = await r.json();
      if (cancelled) return;
      setEvents(json.agent.events ?? []);
      setToolCalls(json.agent.toolCalls ?? []);
    }
    refresh();
    const interval = setInterval(refresh, 1500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [agent.id]);

  const inProgress = agent.status === 'running' || agent.status === 'planning';

  // Live thought stream: assemble from streamLog text deltas
  const liveThought = streamLog
    .filter((e) => e.agentRunId === agent.id && e.type === 'thought_chunk')
    .map((e) => (e.data as any).text)
    .join('');

  return (
    <>
      <div className="border-b border-line px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-fg-muted">
              <AgentIcon type={agent.agentType} />
              {agentLabel(agent.agentType)}
            </div>
            <div className="mt-1 truncate text-sm font-medium">{agent.title}</div>
            <div className="mt-0.5 line-clamp-2 text-2xs text-fg-dim">{agent.objective}</div>
          </div>
          <StatusPill status={agent.status} />
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2 text-2xs">
          <KV k="model" v={`${agent.modelProvider}/${agent.modelName}`} mono />
          <KV k="tools" v={`${agent.toolCallsUsed}/${agent.maxToolCalls}`} mono />
          <KV k="budget" v={`${formatUsd(agent.budgetUsedUsd)} / ${formatUsd(agent.maxBudgetUsd)}`} mono />
          <KV k="confidence" v={agent.confidence != null ? formatPct(agent.confidence * 100) : '—'} mono />
        </div>
        <div className="mt-2 flex items-center justify-between text-2xs">
          <div className="text-fg-dim truncate">{agent.currentStep ?? '—'}</div>
          <div className="flex items-center gap-1">
            {agent.status !== 'completed' && agent.status !== 'cancelled' && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-2xs"
                onClick={async () => {
                  const r = await fetch(`/api/agents/${agent.id}/cancel`, { method: 'POST' });
                  if (r.ok) toast('Agent cancelled');
                }}
              >
                Cancel
              </Button>
            )}
            {agent.status === 'waiting_approval' && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-2xs"
                onClick={async () => {
                  const r = await fetch(`/api/agents/${agent.id}/resume`, { method: 'POST' });
                  if (r.ok) toast('Agent resumed');
                }}
              >
                Resume
              </Button>
            )}
          </div>
        </div>
      </div>
      <Tabs defaultValue="events" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="px-3">
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="tools">Tool calls</TabsTrigger>
          <TabsTrigger value="result">Result</TabsTrigger>
        </TabsList>
        <TabsContent value="events" className="min-h-0 flex-1 overflow-hidden mt-0">
          <ScrollArea className="h-full px-3 pb-3">
            <ul className="space-y-1.5 py-2">
              {inProgress && liveThought && (
                <li className="rounded-md border border-line bg-bg p-2 text-xs text-fg-dim">
                  <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-accent-amber">
                    <Loader2 className="size-3 animate-spin" /> live thought
                  </div>
                  <div className="mt-1 whitespace-pre-wrap font-mono">{liveThought}</div>
                </li>
              )}
              {events.length === 0 && !liveThought && (
                <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                  No events yet.
                </li>
              )}
              {[...events].reverse().map((e: any) => (
                <li key={e.id} className="rounded-md border border-line bg-bg p-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-fg-muted">
                      {iconForEvent(e.type)} {e.type.replace(/_/g, ' ')}
                    </div>
                    <div className="font-mono text-2xs text-fg-muted">
                      {new Date(e.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <div className="mt-1 whitespace-pre-wrap text-xs text-fg-dim">{e.content}</div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="tools" className="min-h-0 flex-1 overflow-hidden mt-0">
          <ScrollArea className="h-full px-3 pb-3">
            <ul className="space-y-1.5 py-2">
              {toolCalls.length === 0 && (
                <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                  No tool calls yet.
                </li>
              )}
              {toolCalls.map((tc: any) => (
                <li key={tc.id} className="rounded-md border border-line bg-bg p-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="font-mono text-xs text-fg">{tc.toolName}</div>
                    <div className="flex items-center gap-2 text-2xs text-fg-muted">
                      {tc.status === 'completed' ? (
                        <CheckCircle2 className="size-3 text-accent-green" />
                      ) : tc.status === 'failed' ? (
                        <XCircle className="size-3 text-accent-red" />
                      ) : (
                        <Loader2 className="size-3 animate-spin text-accent-amber" />
                      )}
                      {tc.durationMs != null ? formatDuration(tc.durationMs) : '—'}
                    </div>
                  </div>
                  <details className="mt-1">
                    <summary className="cursor-pointer text-2xs text-fg-muted">input</summary>
                    <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded border border-line bg-bg-panelAlt p-1.5 font-mono text-2xs text-fg-dim">
                      {JSON.stringify(tc.input, null, 2)}
                    </pre>
                  </details>
                  {tc.output && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-2xs text-fg-muted">output</summary>
                      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded border border-line bg-bg-panelAlt p-1.5 font-mono text-2xs text-fg-dim">
                        {JSON.stringify(tc.output, null, 2).slice(0, 4000)}
                      </pre>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="result" className="min-h-0 flex-1 overflow-hidden mt-0">
          <ScrollArea className="h-full px-3 pb-3">
            <div className="py-2 text-xs">
              {agent.resultSummary ? (
                <pre className="whitespace-pre-wrap rounded-md border border-line bg-bg p-3 font-mono text-fg-dim">{agent.resultSummary}</pre>
              ) : (
                <div className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                  No result yet.
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </>
  );
}

function ArtifactPreview({
  artifact,
  canApprove,
  artifacts,
  onSelect,
  onAfterDecision,
}: {
  artifact: Artifact;
  canApprove: boolean;
  artifacts: Artifact[];
  onSelect: (id: string) => void;
  onAfterDecision: () => void;
}) {
  const pending = artifact.approvals?.[0]?.status === 'pending';
  return (
    <>
      <div className="border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-fg-muted">
          <FileText className="size-3.5" />
          {artifactTypeLabel(artifact.type)}
        </div>
        <div className="mt-1 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{artifact.title}</div>
            <div className="mt-0.5 text-2xs text-fg-muted">
              {formatRelativeTime(artifact.createdAt)} · v{artifact.version}
            </div>
          </div>
          <StatusPill status={artifact.status} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {artifacts.map((a: Artifact) => (
            <button
              key={a.id}
              onClick={() => onSelect(a.id)}
              className={`rounded-md border px-1.5 py-0.5 text-2xs ${
                a.id === artifact.id
                  ? 'border-fg/40 bg-bg-panelAlt text-fg'
                  : 'border-line bg-bg text-fg-dim hover:bg-bg-panelAlt'
              }`}
            >
              {artifactTypeLabel(a.type)}
            </button>
          ))}
        </div>
        {(canApprove || true) && pending && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="green"
              className="h-7 px-2 text-2xs"
              disabled={!canApprove}
              onClick={async () => {
                const r = await fetch(`/api/artifacts/${artifact.id}/approve`, { method: 'POST' });
                if (r.ok) {
                  toast.success('Approved');
                  onAfterDecision();
                } else toast.error('Forbidden');
              }}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7 px-2 text-2xs"
              disabled={!canApprove}
              onClick={async () => {
                const r = await fetch(`/api/artifacts/${artifact.id}/reject`, { method: 'POST' });
                if (r.ok) {
                  toast.success('Rejected');
                  onAfterDecision();
                } else toast.error('Forbidden');
              }}
            >
              Reject
            </Button>
            <Button
              size="sm"
              variant="amber"
              className="h-7 px-2 text-2xs"
              disabled={!canApprove}
              onClick={async () => {
                const r = await fetch(`/api/artifacts/${artifact.id}/request-revision`, {
                  method: 'POST',
                });
                if (r.ok) {
                  toast.success('Revision requested');
                  onAfterDecision();
                } else toast.error('Forbidden');
              }}
            >
              Request revision
            </Button>
            <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-2xs ml-auto">
              <Link href={`/artifacts/${artifact.id}`}>Open full →</Link>
            </Button>
          </div>
        )}
        {!pending && (
          <div className="mt-2 flex items-center gap-1.5">
            <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-2xs ml-auto">
              <Link href={`/artifacts/${artifact.id}`}>Open full →</Link>
            </Button>
          </div>
        )}
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <article className="prose prose-invert max-w-none px-4 py-3 text-xs leading-relaxed [&_h1]:text-base [&_h2]:text-sm [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-xs [&_h3]:mt-3 [&_h3]:mb-1 [&_table]:my-2 [&_table]:text-xs [&_th]:text-2xs [&_th]:uppercase [&_th]:tracking-wide [&_td]:py-1 [&_td]:px-1.5 [&_th]:py-1 [&_th]:px-1.5 [&_th]:border-b [&_th]:border-line [&_td]:border-b [&_td]:border-line/50 [&_pre]:text-2xs [&_code]:text-2xs [&_p]:my-1.5 [&_ul]:my-1.5 [&_ol]:my-1.5 [&_li]:my-0.5">
          <SimpleMarkdown source={artifact.contentMarkdown} />
        </article>
      </ScrollArea>
    </>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="rounded-md border border-line bg-bg p-1.5">
      <div className="text-2xs uppercase tracking-wide text-fg-muted">{k}</div>
      <div className={`mt-0.5 truncate text-xs text-fg ${mono ? 'font-mono' : ''}`}>{v}</div>
    </div>
  );
}

function iconForEvent(type: string) {
  if (type === 'tool_call') return <Beaker className="size-3 text-fg-dim" />;
  if (type === 'tool_result') return <CheckCircle2 className="size-3 text-accent-green" />;
  if (type === 'artifact_created') return <FileText className="size-3 text-accent-blue" />;
  if (type === 'approval_requested') return <Clock className="size-3 text-accent-amber" />;
  if (type === 'error') return <XCircle className="size-3 text-accent-red" />;
  return <Activity className="size-3 text-fg-muted" />;
}

