'use client';

import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

interface ProcessRunRow {
  id: string;
  parameters: Record<string, any> | null;
  telemetry: Record<string, any> | null;
}
interface CellLotRow {
  id: string;
  scrapPercent: number | null;
  rollCodes?: string[];
}

const X_LABEL = 'Cumulative shear energy (kWh/kg-eq)';
const Y_LABEL = 'Calender pressure (MPa)';
const X_RANGE: [number, number] = [5.5, 9.5];
const Y_RANGE: [number, number] = [85, 105];
const GRID = 15;
const SHEAR_OPT = 8.6;
const PRESSURE_OPT = 95;

function predictScrap(shear: number, pressure: number) {
  // Quadratic surface centered at the optimum: low scrap inside, high scrap outside.
  const ds = (shear - SHEAR_OPT) / 1.6;
  const dp = (pressure - PRESSURE_OPT) / 6;
  const base = 5.0 + 12 * ds * ds + 6 * dp * dp + 1.4 * ds * dp;
  // Penalize low shear region (post-maintenance regime) more heavily.
  const lowShearPenalty = shear < 7.5 ? (7.5 - shear) * 4.5 : 0;
  return Math.max(2, base + lowShearPenalty);
}

function colorFor(value: number) {
  if (value <= 6) return '#22C55E';
  if (value <= 9) return '#84CC16';
  if (value <= 12) return '#F5A524';
  if (value <= 15) return '#F97316';
  return '#EF4444';
}

interface Props {
  data: { runs: ProcessRunRow[]; lots: CellLotRow[] };
}

export function ProcessWindowMap({ data }: Props) {
  const [hover, setHover] = useState<{ x: number; y: number; v: number } | null>(null);
  const grid = useMemo(() => {
    const cells: Array<{ ix: number; iy: number; x: number; y: number; value: number }> = [];
    for (let iy = 0; iy < GRID; iy++) {
      for (let ix = 0; ix < GRID; ix++) {
        const x = X_RANGE[0] + ((X_RANGE[1] - X_RANGE[0]) * ix) / (GRID - 1);
        const y = Y_RANGE[0] + ((Y_RANGE[1] - Y_RANGE[0]) * iy) / (GRID - 1);
        cells.push({ ix, iy, x, y, value: predictScrap(x, y) });
      }
    }
    return cells;
  }, []);

  const overlays = useMemo(() => {
    return data.runs
      .map((r) => {
        const x = (r.telemetry as any)?.cumulativeShearKwhPerKg as number | undefined;
        const y = (r.parameters as any)?.calenderPressureMPa as number | undefined;
        if (x == null || y == null) return null;
        return { id: r.id, x, y };
      })
      .filter((v): v is { id: string; x: number; y: number } => Boolean(v));
  }, [data.runs]);

  const W = 720;
  const H = 480;
  const PAD = 48;
  const PLOT_W = W - PAD * 2;
  const PLOT_H = H - PAD * 2;
  const cellW = PLOT_W / GRID;
  const cellH = PLOT_H / GRID;

  const xToPx = (x: number) => PAD + ((x - X_RANGE[0]) / (X_RANGE[1] - X_RANGE[0])) * PLOT_W;
  const yToPx = (y: number) => H - PAD - ((y - Y_RANGE[0]) / (Y_RANGE[1] - Y_RANGE[0])) * PLOT_H;

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <rect x={PAD} y={PAD} width={PLOT_W} height={PLOT_H} fill="#0B0B0B" stroke="#2A2A2A" />
        {grid.map((c) => {
          const px = xToPx(c.x) - cellW / 2;
          const py = yToPx(c.y) - cellH / 2;
          return (
            <rect
              key={`${c.ix}-${c.iy}`}
              x={px}
              y={py}
              width={cellW}
              height={cellH}
              fill={colorFor(c.value)}
              opacity={0.65}
              onMouseEnter={() => setHover({ x: c.x, y: c.y, v: c.value })}
              onMouseLeave={() => setHover(null)}
            />
          );
        })}
        {/* Recommended setpoint marker */}
        <g>
          <circle cx={xToPx(SHEAR_OPT)} cy={yToPx(PRESSURE_OPT)} r={9} fill="none" stroke="#F5F5F5" strokeWidth={1.5} />
          <circle cx={xToPx(SHEAR_OPT)} cy={yToPx(PRESSURE_OPT)} r={3} fill="#F5F5F5" />
          <text x={xToPx(SHEAR_OPT) + 14} y={yToPx(PRESSURE_OPT) + 4} fontSize={10} fill="#F5F5F5" fontFamily="JetBrains Mono">
            setpoint 8.6 / 95
          </text>
        </g>
        {/* Historic process runs */}
        {overlays.map((o) => (
          <circle
            key={o.id}
            cx={xToPx(o.x)}
            cy={yToPx(o.y)}
            r={4.5}
            fill="#0B0B0B"
            stroke="#F5F5F5"
            strokeWidth={1.2}
          />
        ))}
        {/* Axes */}
        <line x1={PAD} x2={PAD} y1={PAD} y2={H - PAD} stroke="#3A3A3A" />
        <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="#3A3A3A" />
        {[X_RANGE[0], (X_RANGE[0] + X_RANGE[1]) / 2, X_RANGE[1]].map((x) => (
          <text key={x} x={xToPx(x)} y={H - PAD + 18} fontSize={10} fill="#A3A3A3" textAnchor="middle" fontFamily="JetBrains Mono">
            {x.toFixed(1)}
          </text>
        ))}
        {[Y_RANGE[0], (Y_RANGE[0] + Y_RANGE[1]) / 2, Y_RANGE[1]].map((y) => (
          <text key={y} x={PAD - 8} y={yToPx(y) + 4} fontSize={10} fill="#A3A3A3" textAnchor="end" fontFamily="JetBrains Mono">
            {y.toFixed(0)}
          </text>
        ))}
        <text x={W / 2} y={H - 6} fontSize={11} fill="#A3A3A3" textAnchor="middle">
          {X_LABEL}
        </text>
        <text
          x={14}
          y={H / 2}
          fontSize={11}
          fill="#A3A3A3"
          textAnchor="middle"
          transform={`rotate(-90, 14, ${H / 2})`}
        >
          {Y_LABEL}
        </text>
      </svg>
      <div className="flex flex-wrap items-center gap-3 text-2xs text-fg-muted">
        <span className="font-mono">Predicted scrap %</span>
        {[
          ['≤6%', '#22C55E'],
          ['6–9%', '#84CC16'],
          ['9–12%', '#F5A524'],
          ['12–15%', '#F97316'],
          ['>15%', '#EF4444'],
        ].map(([label, color]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-sm')} style={{ background: color as string }} />
            <span>{label}</span>
          </span>
        ))}
        <span className="ml-auto font-mono">
          {hover ? `cell: shear ${hover.x.toFixed(2)} · pressure ${hover.y.toFixed(0)} → ${hover.v.toFixed(1)}%` : '\u00a0'}
        </span>
      </div>
    </div>
  );
}
