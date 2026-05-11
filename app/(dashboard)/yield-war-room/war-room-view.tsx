'use client';

import { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  BarChart,
  Bar,
} from 'recharts';
import { AlertTriangle, AlertCircle, Activity, TrendingDown } from 'lucide-react';
import { LaunchDemoButton } from '../mission-control/launch-demo-button';

export function WarRoomView({ data }: { data: any }) {
  const { lots, defects, runs, outcomes } = data;
  const splitDate = '2026-04-08T00:00:00.000Z';

  const lotSeries = lots.map((l: any) => ({
    date: new Date(l.buildDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    rawDate: l.buildDate,
    yield: l.yieldPercent,
    scrap: l.scrapPercent,
    lotCode: l.lotCode,
  }));

  const defectSummary = useMemo(() => {
    const byType: Record<string, { type: string; pre: number; post: number }> = {};
    for (const d of defects) {
      const key = d.defectType;
      byType[key] ||= { type: key, pre: 0, post: 0 };
      if (new Date(d.createdAt) < new Date(splitDate)) byType[key].pre += 1;
      else byType[key].post += 1;
    }
    return Object.values(byType);
  }, [defects]);

  const driverScores = useMemo(() => {
    return [
      { driver: 'Reduced cumulative shear energy', score: 0.84 },
      { driver: 'CB-17 D90 tail shift', score: 0.74 },
      { driver: 'Chamber humidity rise', score: 0.42 },
      { driver: 'Calender pressure drift', score: 0.18 },
      { driver: 'Operator changeover', score: 0.12 },
    ];
  }, []);

  const lastLot = lotSeries[lotSeries.length - 1];
  const firstLot = lotSeries[0];
  const scrapDelta = lastLot && firstLot ? lastLot.scrap - firstLot.scrap : 0;
  const warrantyCount = outcomes.filter((o: any) => o.outcomeType === 'warranty').length;
  const fieldFails = outcomes.filter((o: any) => o.outcomeType === 'field_failure').length;

  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">yield war room</div>
            <h1 className="mt-1 text-base font-medium tracking-tight">Line 2 — live yield posture</h1>
            <p className="mt-1 text-xs text-fg-dim">
              Production-line situational awareness. Cross-link lots, defects, suppliers, and field outcomes.
            </p>
          </div>
          <LaunchDemoButton />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Kpi label="Latest lot scrap" value={lastLot ? `${lastLot.scrap.toFixed(1)}%` : '—'} delta={scrapDelta > 0 ? `+${scrapDelta.toFixed(1)} pp` : `${scrapDelta.toFixed(1)} pp`} negative={scrapDelta > 0} icon={<TrendingDown className="size-3.5 text-accent-red" />} />
          <Kpi label="Defect events (post)" value={`${defects.filter((d: any) => new Date(d.createdAt) >= new Date(splitDate)).length}`} icon={<AlertTriangle className="size-3.5 text-accent-amber" />} />
          <Kpi label="Warranty returns" value={`${warrantyCount}`} icon={<AlertCircle className="size-3.5 text-accent-amber" />} />
          <Kpi label="Field failures" value={`${fieldFails}`} icon={<Activity className="size-3.5 text-accent-red" />} />
        </div>
      </div>

      <div className="grid grid-cols-12 gap-3 p-4">
        <Panel title="Yield / scrap trend" hint="Cell lots, build date" className="col-span-12 lg:col-span-7">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lotSeries} margin={{ top: 16, right: 24, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#2A2A2A" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: '#A3A3A3', fontSize: 10 }} stroke="#2A2A2A" />
                <YAxis yAxisId="left" tick={{ fill: '#A3A3A3', fontSize: 10 }} stroke="#2A2A2A" domain={[80, 100]} unit="%" />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#A3A3A3', fontSize: 10 }} stroke="#2A2A2A" domain={[0, 20]} unit="%" />
                <Tooltip contentStyle={{ background: '#101010', border: '1px solid #2A2A2A', fontSize: 12, color: '#F5F5F5' }} />
                <ReferenceLine yAxisId="right" y={10} stroke="#EF4444" strokeDasharray="4 4" label={{ value: 'scrap target', fill: '#EF4444', fontSize: 10, position: 'right' }} />
                <Line yAxisId="left" type="monotone" dataKey="yield" stroke="#22C55E" strokeWidth={1.5} dot={{ r: 2 }} />
                <Line yAxisId="right" type="monotone" dataKey="scrap" stroke="#EF4444" strokeWidth={1.5} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <Legend
            items={[
              { color: '#22C55E', label: 'yield %' },
              { color: '#EF4444', label: 'scrap %' },
            ]}
          />
        </Panel>

        <Panel title="Defect mix" hint="Pre vs post mixer maintenance" className="col-span-12 lg:col-span-5">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defectSummary} margin={{ top: 16, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#2A2A2A" strokeDasharray="3 3" />
                <XAxis dataKey="type" tick={{ fill: '#A3A3A3', fontSize: 10 }} stroke="#2A2A2A" interval={0} angle={-30} height={56} textAnchor="end" />
                <YAxis tick={{ fill: '#A3A3A3', fontSize: 10 }} stroke="#2A2A2A" />
                <Tooltip contentStyle={{ background: '#101010', border: '1px solid #2A2A2A', fontSize: 12, color: '#F5F5F5' }} />
                <Bar dataKey="pre" fill="#3B82F6" />
                <Bar dataKey="post" fill="#F5A524" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Legend
            items={[
              { color: '#3B82F6', label: 'pre-maintenance' },
              { color: '#F5A524', label: 'post-maintenance' },
            ]}
          />
        </Panel>

        <Panel title="Suspect drivers" hint="Bayesian-ish ranking from agent runs" className="col-span-12 lg:col-span-7">
          <ul className="divide-y divide-line">
            {driverScores.map((d) => (
              <li key={d.driver} className="flex items-center justify-between py-2 text-xs">
                <span className="text-fg">{d.driver}</span>
                <span className="font-mono text-fg-dim">
                  {d.score.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Live defect feed" hint={`${defects.length} defects total`} className="col-span-12 lg:col-span-5">
          <div className="max-h-72 overflow-y-auto pr-1 scroll-area-thin">
            <ul className="space-y-1">
              {defects.slice(-12).reverse().map((d: any) => (
                <li key={d.id} className="rounded-md border border-line bg-bg p-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-2xs text-fg-muted">{d.defectType}</span>
                    <span
                      className={`text-2xs ${
                        d.severity === 'high'
                          ? 'text-accent-red'
                          : d.severity === 'medium'
                            ? 'text-accent-amber'
                            : 'text-fg-dim'
                      }`}
                    >
                      {d.severity}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-fg-dim">{d.imageUrl}</div>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, hint, children, className }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`panel border-line bg-bg-panel p-3 ${className ?? ''}`}>
      <div className="mb-2 flex items-baseline justify-between">
        <div className="text-xs font-medium text-fg">{title}</div>
        {hint && <div className="font-mono text-2xs text-fg-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Kpi({ label, value, delta, negative, icon }: { label: string; value: string; delta?: string; negative?: boolean; icon?: React.ReactNode }) {
  return (
    <div className="panel border-line bg-bg-panel p-2.5">
      <div className="flex items-center justify-between text-2xs uppercase tracking-wide text-fg-muted">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-1 font-mono text-base text-fg">{value}</div>
      {delta && (
        <div className={`mt-0.5 font-mono text-2xs ${negative ? 'text-accent-red' : 'text-accent-green'}`}>{delta}</div>
      )}
    </div>
  );
}

function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-3 text-2xs text-fg-dim">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </div>
      ))}
    </div>
  );
}
