'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Beaker,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  XCircle,
} from 'lucide-react';
import { useSse } from '@/lib/hooks/use-sse';
import { StatusPill } from '@/components/mission/status-pill';
import { AgentIcon, agentLabel, artifactTypeLabel } from '@/components/mission/agent-icon';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { formatDuration, formatPct, formatRelativeTime, formatUsd } from '@/lib/utils';
import { toast } from 'sonner';

export function AgentDetail({ initial }: { initial: any }) {
  const [agent, setAgent] = useState<any>(initial);
  const [liveText, setLiveText] = useState('');

  // Refresh
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const r = await fetch(`/api/agents/${initial.id}`);
      if (!r.ok) return;
      const json = await r.json();
      if (cancelled) return;
      setAgent(json.agent);
    };
    refresh();
    const t = setInterval(refresh, 1500);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [initial.id]);

  useSse(`/api/agents/${initial.id}/stream`, (data) => {
    if ((data as any).type === 'thought_chunk') {
      setLiveText((s) => s + ((data as any).text ?? ''));
    } else if ((data as any).type === 'status_change') {
      setLiveText('');
    }
  });

  const inProgress = agent.status === 'running' || agent.status === 'planning';

  return (
    <div className="grid w-full grid-cols-12 gap-3 p-3">
      <div className="col-span-12 lg:col-span-8 flex flex-col gap-3">
        <div className="panel border-line bg-bg-panel p-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-fg-muted">
                <AgentIcon type={agent.agentType} />
                {agentLabel(agent.agentType)}
              </div>
              <h1 className="mt-1 text-base font-medium tracking-tight">{agent.title}</h1>
              <p className="mt-1 text-xs text-fg-dim">{agent.objective}</p>
            </div>
            <StatusPill status={agent.status} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <KV k="model" v={`${agent.modelProvider}/${agent.modelName}`} />
            <KV k="tools" v={`${agent.toolCallsUsed} / ${agent.maxToolCalls}`} />
            <KV k="budget" v={`${formatUsd(agent.budgetUsedUsd)} / ${formatUsd(agent.maxBudgetUsd)}`} />
            <KV k="confidence" v={agent.confidence != null ? formatPct(agent.confidence * 100) : '—'} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {agent.status !== 'completed' && agent.status !== 'cancelled' && (
              <Button
                size="sm"
                variant="ghost"
                className="text-xs"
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
                className="text-xs"
                onClick={async () => {
                  const r = await fetch(`/api/agents/${agent.id}/resume`, { method: 'POST' });
                  if (r.ok) toast('Agent resumed');
                }}
              >
                Resume
              </Button>
            )}
            <Button asChild size="sm" variant="ghost" className="text-xs">
              <Link href={`/missions/${agent.missionId}`}>← Back to mission</Link>
            </Button>
          </div>
        </div>

        <div className="panel border-line bg-bg-panel">
          <Tabs defaultValue="events" className="flex min-h-[480px] flex-col">
            <TabsList className="px-3">
              <TabsTrigger value="events">Events</TabsTrigger>
              <TabsTrigger value="tools">Tool calls ({agent.toolCalls.length})</TabsTrigger>
              <TabsTrigger value="result">Result</TabsTrigger>
            </TabsList>
            <TabsContent value="events" className="min-h-0 flex-1 overflow-hidden mt-0">
              <ScrollArea className="h-[480px] px-3 pb-3">
                <ul className="space-y-1.5 py-2">
                  {inProgress && liveText && (
                    <li className="rounded-md border border-line bg-bg p-2 text-xs text-fg-dim">
                      <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-accent-amber">
                        <Loader2 className="size-3 animate-spin" /> live thought
                      </div>
                      <div className="mt-1 whitespace-pre-wrap font-mono">{liveText}</div>
                    </li>
                  )}
                  {agent.events.length === 0 && !liveText && (
                    <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                      No events yet.
                    </li>
                  )}
                  {[...agent.events].reverse().map((e: any) => (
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
              <ScrollArea className="h-[480px] px-3 pb-3">
                <ul className="space-y-1.5 py-2">
                  {agent.toolCalls.length === 0 && (
                    <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                      No tool calls.
                    </li>
                  )}
                  {agent.toolCalls.map((tc: any) => (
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
              <ScrollArea className="h-[480px] px-3 pb-3">
                <div className="py-2 text-xs">
                  {agent.resultSummary ? (
                    <pre className="whitespace-pre-wrap rounded-md border border-line bg-bg p-3 font-mono text-fg-dim">
                      {agent.resultSummary}
                    </pre>
                  ) : (
                    <div className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                      No result yet.
                    </div>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <aside className="col-span-12 flex flex-col gap-3 lg:col-span-4">
        <div className="panel border-line bg-bg-panel p-3">
          <div className="flex items-center justify-between text-2xs uppercase tracking-wide text-fg-muted">
            <span>Artifacts</span>
            <span className="font-mono">{agent.artifacts.length}</span>
          </div>
          <ul className="mt-2 space-y-1">
            {agent.artifacts.length === 0 && (
              <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                None yet.
              </li>
            )}
            {agent.artifacts.map((a: any) => (
              <li key={a.id} className="rounded-md border border-line bg-bg p-2">
                <Link href={`/artifacts/${a.id}`} className="block">
                  <div className="flex items-center justify-between text-2xs uppercase tracking-wide text-fg-muted">
                    <span>{artifactTypeLabel(a.type)}</span>
                    <StatusPill status={a.status} withDot={false} />
                  </div>
                  <div className="mt-1 truncate text-xs text-fg">{a.title}</div>
                  <div className="mt-1 text-2xs text-fg-muted">{formatRelativeTime(a.createdAt)}</div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md border border-line bg-bg p-2">
      <div className="text-2xs uppercase tracking-wide text-fg-muted">{k}</div>
      <div className="mt-0.5 truncate font-mono text-xs text-fg">{v}</div>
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
