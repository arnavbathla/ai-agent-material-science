'use client';

import { useRef, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import type { CsvEntity } from '@/lib/csv/templates';
import { formatDate } from '@/lib/utils';

interface Props {
  project: { id: string; name: string };
  data: {
    batches: any[];
    runs: any[];
    rolls: any[];
    lots: any[];
    tests: any[];
    defects: any[];
    fields: any[];
  };
  templates: Record<CsvEntity, { fields: string[]; example: string[]; description: string }>;
}

const ENTITY_LABEL: Record<CsvEntity, string> = {
  material_batches: 'Material batches',
  process_runs: 'Process runs',
  cell_lots: 'Cell lots',
  test_results: 'Test results',
};

export function DataBrowser({ project, data, templates }: Props) {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">data browser</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">{project.name}</h1>
        <p className="mt-1 text-xs text-fg-dim">
          Browse seeded and imported data, and ingest CSV updates from the lab/MES.
        </p>
      </div>
      <div className="flex-1 overflow-y-auto p-4 scroll-area-thin">
        <Tabs defaultValue="batches" className="space-y-3">
          <TabsList>
            <TabsTrigger value="batches">Batches ({data.batches.length})</TabsTrigger>
            <TabsTrigger value="runs">Process runs ({data.runs.length})</TabsTrigger>
            <TabsTrigger value="rolls">Rolls ({data.rolls.length})</TabsTrigger>
            <TabsTrigger value="lots">Cell lots ({data.lots.length})</TabsTrigger>
            <TabsTrigger value="tests">Tests ({data.tests.length})</TabsTrigger>
            <TabsTrigger value="defects">Defects ({data.defects.length})</TabsTrigger>
            <TabsTrigger value="fields">Field outcomes ({data.fields.length})</TabsTrigger>
            <TabsTrigger value="import">CSV import</TabsTrigger>
          </TabsList>
          <TabsContent value="batches">
            <Table
              columns={[
                ['Batch', (r) => r.batchCode],
                ['Type', (r) => r.materialType],
                ['Supplier', (r) => r.supplier],
                ['D90', (r) => r.particleSizeD90?.toFixed(0) ?? '—'],
                ['Moisture (ppm)', (r) => r.moisturePpm?.toFixed(0) ?? '—'],
                ['Received', (r) => formatDate(r.receivedAt)],
              ]}
              rows={data.batches}
            />
          </TabsContent>
          <TabsContent value="runs">
            <Table
              columns={[
                ['Run', (r) => r.runCode],
                ['Line', (r) => r.lineName],
                ['Type', (r) => r.processType],
                ['Shear', (r) => r.telemetry?.cumulativeShearKwhPerKg?.toFixed(2) ?? '—'],
                ['Press (MPa)', (r) => r.parameters?.calenderPressureMPa?.toFixed(0) ?? '—'],
                ['Operator', (r) => r.operator ?? '—'],
                ['Started', (r) => formatDate(r.startedAt)],
              ]}
              rows={data.runs}
            />
          </TabsContent>
          <TabsContent value="rolls">
            <Table
              columns={[
                ['Roll', (r) => r.rollCode],
                ['Adhesion', (r) => r.adhesionNPerM?.toFixed(0) ?? '—'],
                ['Porosity', (r) => r.porosity?.toFixed(3) ?? '—'],
                ['Defect rate', (r) => r.defectRate?.toFixed(3) ?? '—'],
                ['Loading', (r) => r.loadingMgCm2?.toFixed(2) ?? '—'],
              ]}
              rows={data.rolls}
            />
          </TabsContent>
          <TabsContent value="lots">
            <Table
              columns={[
                ['Lot', (r) => r.lotCode],
                ['Format', (r) => r.cellFormat],
                ['Yield %', (r) => r.yieldPercent?.toFixed(1) ?? '—'],
                ['Scrap %', (r) => r.scrapPercent?.toFixed(1) ?? '—'],
                ['Top failure', (r) => (r.topFailureModes ?? []).join(', ')],
                ['Built', (r) => formatDate(r.buildDate)],
              ]}
              rows={data.lots}
            />
          </TabsContent>
          <TabsContent value="tests">
            <Table
              columns={[
                ['Type', (r) => r.testType],
                ['Lot', (r) => r.cellLotId ? data.lots.find((l) => l.id === r.cellLotId)?.lotCode ?? '—' : '—'],
                ['Roll', (r) => r.electrodeRollId ? data.rolls.find((l) => l.id === r.electrodeRollId)?.rollCode ?? '—' : '—'],
                ['Pass', (r) => (r.passFail == null ? '—' : r.passFail ? 'pass' : 'fail')],
                ['Result', (r) => Object.entries(r.result ?? {}).map(([k, v]) => `${k}=${v}`).slice(0, 2).join(', ')],
              ]}
              rows={data.tests}
            />
          </TabsContent>
          <TabsContent value="defects">
            <Table
              columns={[
                ['Type', (r) => r.defectType],
                ['Severity', (r) => r.severity],
                ['Run', (r) => r.processRunId ? data.runs.find((p) => p.id === r.processRunId)?.runCode ?? '—' : '—'],
                ['Captured', (r) => formatDate(r.createdAt)],
              ]}
              rows={data.defects}
            />
          </TabsContent>
          <TabsContent value="fields">
            <Table
              columns={[
                ['Lot', (r) => data.lots.find((l) => l.id === r.cellLotId)?.lotCode ?? '—'],
                ['Outcome', (r) => r.outcomeType],
                ['Description', (r) => r.description],
                ['Date', (r) => formatDate(r.createdAt)],
              ]}
              rows={data.fields}
            />
          </TabsContent>
          <TabsContent value="import">
            <ImportPanel projectId={project.id} templates={templates} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Table({
  columns,
  rows,
}: {
  columns: [string, (r: any) => React.ReactNode][];
  rows: any[];
}) {
  return (
    <ScrollArea className="max-h-[70vh]">
      <table className="w-full text-xs">
        <thead className="sticky top-0 z-10 border-b border-line bg-bg-panel text-2xs uppercase tracking-wide text-fg-muted">
          <tr>
            {columns.map(([k]) => (
              <th key={k} className="px-3 py-2 text-left">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-3 py-8 text-center text-2xs text-fg-muted">
                No rows.
              </td>
            </tr>
          )}
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className="border-b border-line/60 last:border-b-0 hover:bg-bg-panel">
              {columns.map(([k, render]) => (
                <td key={k} className="px-3 py-1.5 align-top text-fg-dim">
                  {render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollArea>
  );
}

function ImportPanel({
  projectId,
  templates,
}: {
  projectId: string;
  templates: Record<CsvEntity, { fields: string[]; example: string[]; description: string }>;
}) {
  const [entity, setEntity] = useState<CsvEntity>('material_batches');
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<any>(null);

  async function upload(file: File) {
    setBusy(true);
    setLast(null);
    try {
      const text = await file.text();
      const r = await fetch(`/api/data/import?entity=${entity}&projectId=${projectId}`, {
        method: 'POST',
        body: text,
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error || 'Import failed');
      setLast(json.result);
      toast.success(`Imported ${json.result.inserted + json.result.updated} rows`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="grid grid-cols-12 gap-3">
      <aside className="col-span-12 lg:col-span-4 panel border-line bg-bg-panel p-3">
        <div className="text-2xs uppercase tracking-wide text-fg-muted">Entity</div>
        <div className="mt-2 space-y-1">
          {(Object.keys(templates) as CsvEntity[]).map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEntity(e)}
              className={`w-full rounded-md border px-2 py-1.5 text-left text-xs ${
                entity === e
                  ? 'border-fg/40 bg-bg text-fg'
                  : 'border-line bg-bg-panel-alt text-fg-dim hover:bg-bg'
              }`}
            >
              {ENTITY_LABEL[e]}
            </button>
          ))}
        </div>
      </aside>
      <div className="col-span-12 lg:col-span-8 panel border-line bg-bg-panel p-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-fg">{ENTITY_LABEL[entity]}</h2>
          <a
            href={`/api/data/template?entity=${entity}`}
            download
            className="font-mono text-2xs text-accent-blue hover:underline"
          >
            ↓ download template.csv
          </a>
        </div>
        <p className="mt-1 text-xs text-fg-dim">{templates[entity].description}</p>
        <div className="mt-2 flex flex-wrap gap-1">
          {templates[entity].fields.map((f) => (
            <Badge key={f} variant="muted" className="text-2xs normal-case">
              {f}
            </Badge>
          ))}
        </div>
        <div className="mt-3 rounded-md border border-line bg-bg p-3">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
            }}
            className="block w-full text-xs file:mr-3 file:rounded-md file:border file:border-line file:bg-bg-panel file:px-3 file:py-1.5 file:text-xs file:text-fg hover:file:bg-bg-panel-alt"
          />
          <p className="mt-2 text-2xs text-fg-muted">
            Upload a CSV with the columns listed above. Existing rows with the same business key are upserted.
          </p>
        </div>
        {busy && <div className="mt-3 text-2xs text-fg-muted">Importing…</div>}
        {last && (
          <div className="mt-3 rounded-md border border-line bg-bg p-3 text-xs">
            <div className="grid grid-cols-3 gap-3 text-center">
              <Stat k="inserted" v={last.inserted} />
              <Stat k="updated" v={last.updated} />
              <Stat k="skipped" v={last.skipped} />
            </div>
            {last.errors?.length > 0 && (
              <div className="mt-3 text-2xs text-accent-red">
                {last.errors.length} error(s):
                <ul className="mt-1 space-y-0.5 font-mono text-2xs">
                  {last.errors.slice(0, 5).map((e: any, i: number) => (
                    <li key={i}>· row {e.row}: {e.message}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: number }) {
  return (
    <div>
      <div className="text-2xs uppercase tracking-wide text-fg-muted">{k}</div>
      <div className="mt-0.5 font-mono text-base text-fg">{v}</div>
    </div>
  );
}
