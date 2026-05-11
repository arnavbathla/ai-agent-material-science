'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Button } from '@/components/ui/button';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface Data {
  project: any;
  batches: any[];
  runs: any[];
  rolls: any[];
  lots: any[];
  outcomes: any[];
}

interface NodeBundle {
  kind: 'batch' | 'run' | 'roll' | 'lot' | 'outcome';
  id: string;
  label: string;
  data: any;
}

export function GenealogyView({ data }: { data: Data }) {
  const router = useRouter();
  const [selected, setSelected] = useState<NodeBundle | null>(null);

  const { nodes, edges } = useMemo(() => buildGraph(data), [data]);

  return (
    <div className="grid h-full grid-cols-12 overflow-hidden">
      <div className="col-span-12 lg:col-span-9 h-full min-h-0">
        <div className="border-b border-line p-3 flex items-baseline justify-between">
          <div>
            <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">genealogy</div>
            <h1 className="mt-1 text-base font-medium tracking-tight">Materials genealogy graph</h1>
          </div>
          <div className="text-2xs text-fg-muted">
            {data.batches.length} batches · {data.runs.length} runs · {data.rolls.length} rolls · {data.lots.length} lots
          </div>
        </div>
        <div className="h-[calc(100%-66px)] w-full">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            minZoom={0.2}
            maxZoom={1.4}
            onNodeClick={(_e, node) => {
              const bundle = (node.data as any).__bundle as NodeBundle;
              setSelected(bundle);
            }}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={24} color="#2A2A2A" />
            <Controls showInteractive={false} />
            <MiniMap
              nodeColor={(node) => {
                const k = ((node.data as any).__bundle as NodeBundle).kind;
                if (k === 'batch') return '#3B82F6';
                if (k === 'run') return '#F5A524';
                if (k === 'roll') return '#22C55E';
                if (k === 'lot') return '#A855F7';
                if (k === 'outcome') return '#EF4444';
                return '#6B6B6B';
              }}
              maskColor="rgba(11,11,11,0.8)"
              style={{ background: '#101010' }}
            />
          </ReactFlow>
        </div>
      </div>
      <aside className="col-span-12 lg:col-span-3 h-full min-h-0 border-l border-line bg-bg-panel p-3 overflow-auto scroll-area-thin">
        {!selected ? (
          <div className="text-2xs text-fg-muted">Click any node to inspect or launch a focused mission.</div>
        ) : (
          <div className="space-y-3">
            <div>
              <div className="font-mono text-2xs uppercase tracking-wide text-fg-muted">{selected.kind}</div>
              <div className="text-sm font-medium">{selected.label}</div>
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md border border-line bg-bg p-2 font-mono text-2xs text-fg-dim">
              {JSON.stringify(selected.data, null, 2)}
            </pre>
            <Button
              size="sm"
              variant="amber"
              className="w-full"
              onClick={async () => {
                // Spawn a focused root_cause mission rooted at this node.
                const r = await fetch('/api/missions', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    projectId: data.project.id,
                    title: `Investigate ${selected.label}`,
                    objective: `Investigate root cause and downstream impact of ${selected.kind} "${selected.label}".`,
                    priority: 'high',
                  }),
                });
                if (!r.ok) {
                  toast.error('Failed to create mission');
                  return;
                }
                const { mission } = await r.json();
                // Spawn 3 agents focused on the node
                for (const agentType of ['root_cause', 'supplier_batch', 'process_telemetry']) {
                  await fetch(`/api/missions/${mission.id}/launch`, { method: 'POST' });
                }
                router.push(`/missions/${mission.id}`);
              }}
            >
              <Sparkles className="size-3.5" />
              Launch focused mission
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}

function buildGraph(data: Data): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Layout: 5 vertical lanes (batches | runs | rolls | lots | outcomes), x positions
  const X = { batch: 0, run: 280, roll: 560, lot: 840, outcome: 1120 };
  const ROW = 90;

  const batchById = new Map<string, any>();
  data.batches.forEach((b, i) => {
    batchById.set(b.id, b);
    nodes.push({
      id: `b_${b.id}`,
      position: { x: X.batch, y: i * ROW },
      type: 'default',
      data: {
        label: nodeLabel('Batch', `${b.batchCode}`, `${b.materialType} · ${b.supplier}`),
        __bundle: { kind: 'batch', id: b.id, label: b.batchCode, data: b },
      },
      style: nodeStyle('batch'),
    });
  });

  const runById = new Map<string, any>();
  data.runs.forEach((r, i) => {
    runById.set(r.id, r);
    nodes.push({
      id: `r_${r.id}`,
      position: { x: X.run, y: i * ROW },
      type: 'default',
      data: {
        label: nodeLabel('Run', r.runCode, `${r.processType} · ${r.lineName}`),
        __bundle: { kind: 'run', id: r.id, label: r.runCode, data: r },
      },
      style: nodeStyle('run'),
    });
    const ids: string[] = (r.materialBatchIds as any) ?? [];
    for (const bid of ids) {
      if (batchById.has(bid)) {
        edges.push({ id: `e_b_${bid}_r_${r.id}`, source: `b_${bid}`, target: `r_${r.id}` });
      }
    }
  });

  const rollById = new Map<string, any>();
  data.rolls.forEach((rr, i) => {
    rollById.set(rr.id, rr);
    nodes.push({
      id: `rl_${rr.id}`,
      position: { x: X.roll, y: i * ROW },
      type: 'default',
      data: {
        label: nodeLabel('Roll', rr.rollCode, `adhesion ${rr.adhesionNPerM ?? '—'} N/m`),
        __bundle: { kind: 'roll', id: rr.id, label: rr.rollCode, data: rr },
      },
      style: nodeStyle('roll'),
    });
    if (rr.processRunId && runById.has(rr.processRunId)) {
      edges.push({
        id: `e_r_${rr.processRunId}_rl_${rr.id}`,
        source: `r_${rr.processRunId}`,
        target: `rl_${rr.id}`,
      });
    }
  });

  const lotById = new Map<string, any>();
  data.lots.forEach((l, i) => {
    lotById.set(l.id, l);
    nodes.push({
      id: `l_${l.id}`,
      position: { x: X.lot, y: i * ROW * 1.4 },
      type: 'default',
      data: {
        label: nodeLabel('Lot', l.lotCode, `scrap ${l.scrapPercent}% · yield ${l.yieldPercent}%`),
        __bundle: { kind: 'lot', id: l.id, label: l.lotCode, data: l },
      },
      style: nodeStyle('lot', l.scrapPercent && l.scrapPercent > 10 ? 'warn' : 'ok'),
    });
    const ids: string[] = (l.electrodeRollIds as any) ?? [];
    for (const rid of ids) {
      if (rollById.has(rid)) {
        edges.push({
          id: `e_rl_${rid}_l_${l.id}`,
          source: `rl_${rid}`,
          target: `l_${l.id}`,
        });
      }
    }
  });

  data.outcomes.forEach((o, i) => {
    nodes.push({
      id: `o_${o.id}`,
      position: { x: X.outcome, y: i * ROW * 1.6 },
      type: 'default',
      data: {
        label: nodeLabel('Outcome', o.outcomeType, (o.description ?? '').slice(0, 40)),
        __bundle: { kind: 'outcome', id: o.id, label: o.outcomeType, data: o },
      },
      style: nodeStyle('outcome', o.outcomeType === 'normal' ? 'ok' : 'warn'),
    });
    if (lotById.has(o.cellLotId)) {
      edges.push({
        id: `e_l_${o.cellLotId}_o_${o.id}`,
        source: `l_${o.cellLotId}`,
        target: `o_${o.id}`,
      });
    }
  });

  return { nodes, edges };
}

function nodeStyle(kind: string, severity: 'ok' | 'warn' = 'ok'): React.CSSProperties {
  const palette: Record<string, string> = {
    batch: '#3B82F6',
    run: '#F5A524',
    roll: '#22C55E',
    lot: '#A855F7',
    outcome: '#EF4444',
  };
  const color = palette[kind] ?? '#6B6B6B';
  const border = severity === 'warn' ? '#EF4444' : '#2A2A2A';
  return {
    background: '#101010',
    border: `1px solid ${border}`,
    borderLeft: `3px solid ${color}`,
    color: '#F5F5F5',
    fontSize: 11,
    width: 220,
    padding: 0,
    borderRadius: 6,
  };
}

function nodeLabel(kind: string, title: string, subtitle: string) {
  return (
    <div className="px-2 py-1.5 text-left">
      <div className="text-[10px] uppercase tracking-wide text-fg-muted">{kind}</div>
      <div className="text-xs font-medium leading-tight text-fg">{title}</div>
      {subtitle && <div className="mt-0.5 truncate text-2xs text-fg-dim">{subtitle}</div>}
    </div>
  );
}
