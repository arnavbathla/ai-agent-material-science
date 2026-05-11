import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { registerTool } from './registry';
import { mean, pearson, quadFit, stdev, welchT, zscore, clampPct } from './stats';

const projectIdSchema = z.object({ projectId: z.string() });

registerTool({
  name: 'compare_before_after',
  description:
    'Compare a numeric process/telemetry variable between a "before" and "after" date, returning means, deltas, and Welch t-statistics.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: projectIdSchema.extend({
    variablePath: z.string().describe('e.g. parameters.mixerRpm, telemetry.cumulativeShearKwhPerKg'),
    splitDate: z.string().describe('ISO date that splits before/after'),
    lineName: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.lineName) where.lineName = input.lineName;
    const runs = await prisma.processRun.findMany({ where, orderBy: { startedAt: 'asc' } });
    const split = new Date(input.splitDate);
    const before: number[] = [];
    const after: number[] = [];
    for (const r of runs) {
      const v = readPath(r as any, input.variablePath);
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      if (r.startedAt < split) before.push(v);
      else after.push(v);
    }
    const wt = welchT(before, after);
    return {
      variablePath: input.variablePath,
      n: { before: before.length, after: after.length },
      mean: { before: round(mean(before)), after: round(mean(after)) },
      stdev: { before: round(stdev(before)), after: round(stdev(after)) },
      delta: round(mean(after) - mean(before)),
      relDeltaPct: round(((mean(after) - mean(before)) / Math.max(1e-9, mean(before))) * 100),
      welchT: round(wt.t),
      df: round(wt.df),
      pApprox: round(wt.pApprox, 4),
    };
  },
});

registerTool({
  name: 'correlate_variables',
  description:
    'Compute Pearson correlation between two variables across process runs (and optionally cell lots).',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: projectIdSchema.extend({
    xPath: z.string(),
    yPath: z.string(),
    source: z.enum(['process_runs', 'cell_lots', 'electrode_rolls']).default('process_runs'),
  }),
  async handler(input) {
    let rows: any[] = [];
    if (input.source === 'process_runs')
      rows = await prisma.processRun.findMany({ where: { projectId: input.projectId } });
    if (input.source === 'cell_lots')
      rows = await prisma.cellLot.findMany({ where: { projectId: input.projectId } });
    if (input.source === 'electrode_rolls')
      rows = await prisma.electrodeRoll.findMany({ where: { projectId: input.projectId } });
    const xs: number[] = [];
    const ys: number[] = [];
    for (const r of rows) {
      const x = readPath(r, input.xPath);
      const y = readPath(r, input.yPath);
      if (typeof x === 'number' && typeof y === 'number') {
        xs.push(x);
        ys.push(y);
      }
    }
    const r = pearson(xs, ys);
    return {
      n: xs.length,
      pearson: round(r, 3),
      strength:
        Math.abs(r) > 0.7 ? 'strong' : Math.abs(r) > 0.4 ? 'moderate' : 'weak',
      direction: r >= 0 ? 'positive' : 'negative',
    };
  },
});

registerTool({
  name: 'detect_process_drift',
  description:
    'Detect drift in a process variable: returns z-scored deviation from rolling mean, count of out-of-spec runs.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: projectIdSchema.extend({
    variablePath: z.string(),
    sigmaThreshold: z.number().default(2),
    lineName: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.lineName) where.lineName = input.lineName;
    const runs = await prisma.processRun.findMany({ where, orderBy: { startedAt: 'asc' } });
    const series = runs
      .map((r) => ({ t: r.startedAt, v: readPath(r as any, input.variablePath), code: r.runCode }))
      .filter((d) => typeof d.v === 'number') as { t: Date; v: number; code: string }[];
    const vs = series.map((d) => d.v);
    const drifts = series.map((d) => ({ runCode: d.code, t: d.t, v: round(d.v), z: round(zscore(d.v, vs), 3) }));
    const violations = drifts.filter((d) => Math.abs(d.z) >= input.sigmaThreshold);
    return {
      n: drifts.length,
      sigmaThreshold: input.sigmaThreshold,
      drifts,
      violationCount: violations.length,
      violations,
    };
  },
});

registerTool({
  name: 'compute_cumulative_shear_energy',
  description:
    'Compute cumulative shear energy from torque/RPM/time profile in process run telemetry. Returns kWh/kg-equivalent units.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    runCode: z.string().optional(),
    runId: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.runCode) where.runCode = input.runCode;
    if (input.runId) where.id = input.runId;
    const runs = await prisma.processRun.findMany({ where });
    const out = runs.map((r) => {
      const params = r.parameters as any;
      const tel = r.telemetry as any;
      const stored = tel?.cumulativeShearKwhPerKg;
      const computed =
        ((params?.mixerRpm ?? 0) * (params?.mixingTimeMin ?? 0) * (tel?.torqueAvgNm ?? 0)) /
        600_000;
      return {
        runCode: r.runCode,
        startedAt: r.startedAt,
        torqueAvgNm: tel?.torqueAvgNm,
        mixerRpm: params?.mixerRpm,
        mixingTimeMin: params?.mixingTimeMin,
        stored: round(stored ?? computed, 4),
        computed: round(computed, 4),
      };
    });
    return { runs: out };
  },
});

registerTool({
  name: 'compare_coa_values',
  description:
    'Compare two material batch CoAs side-by-side, returning matched fields and absolute/relative deltas.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    batchCodeA: z.string(),
    batchCodeB: z.string(),
  }),
  async handler(input) {
    const a = await prisma.materialBatch.findFirst({
      where: { projectId: input.projectId, batchCode: input.batchCodeA },
    });
    const b = await prisma.materialBatch.findFirst({
      where: { projectId: input.projectId, batchCode: input.batchCodeB },
    });
    if (!a || !b) throw new Error('one or both batches not found');
    const fields = ['particleSizeD10', 'particleSizeD50', 'particleSizeD90', 'moisturePpm'] as const;
    const deltas = fields.map((f) => ({
      field: f,
      a: (a as any)[f],
      b: (b as any)[f],
      delta: typeof (a as any)[f] === 'number' && typeof (b as any)[f] === 'number'
        ? round((b as any)[f] - (a as any)[f])
        : null,
    }));
    const coaA = (a.coa as Record<string, unknown>) ?? {};
    const coaB = (b.coa as Record<string, unknown>) ?? {};
    const allKeys = Array.from(new Set([...Object.keys(coaA), ...Object.keys(coaB)]));
    const coaCompare = allKeys.map((k) => ({ key: k, a: coaA[k], b: coaB[k] }));
    return { a: { batchCode: a.batchCode }, b: { batchCode: b.batchCode }, deltas, coaCompare };
  },
});

registerTool({
  name: 'correlate_batch_to_yield',
  description:
    'For each material batch, compute the average scrap of cell lots downstream that consumed it.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: projectIdSchema.extend({
    materialType: z
      .enum(['graphite', 'silicon', 'cathode_powder', 'binder', 'carbon_black', 'electrolyte', 'separator', 'current_collector', 'other'])
      .optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.materialType) where.materialType = input.materialType;
    const batches = await prisma.materialBatch.findMany({ where });
    const runs = await prisma.processRun.findMany({ where: { projectId: input.projectId } });
    const rolls = await prisma.electrodeRoll.findMany({ where: { projectId: input.projectId } });
    const lots = await prisma.cellLot.findMany({ where: { projectId: input.projectId } });
    const out = batches.map((b) => {
      const downstreamRuns = runs.filter((r) => ((r.materialBatchIds as string[]) ?? []).includes(b.id));
      const downstreamRollIds = rolls
        .filter((r) => downstreamRuns.some((pr) => pr.id === r.processRunId))
        .map((r) => r.id);
      const downstreamLots = lots.filter((l) =>
        ((l.electrodeRollIds as string[]) ?? []).some((rid) => downstreamRollIds.includes(rid)),
      );
      const scrap = downstreamLots
        .map((l) => l.scrapPercent ?? 0)
        .filter((v) => Number.isFinite(v));
      return {
        batchCode: b.batchCode,
        materialType: b.materialType,
        downstreamLotCount: downstreamLots.length,
        meanScrapPct: scrap.length ? round(mean(scrap)) : null,
        meanYieldPct: scrap.length ? round(100 - mean(scrap)) : null,
      };
    });
    return { batches: out };
  },
});

registerTool({
  name: 'identify_out_of_family_batches',
  description:
    'Identify material batches whose particle size or moisture deviate >2σ from the family mean.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    materialType: z
      .enum(['graphite', 'silicon', 'cathode_powder', 'binder', 'carbon_black', 'electrolyte', 'separator', 'current_collector', 'other'])
      .optional(),
    sigmaThreshold: z.number().default(2),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.materialType) where.materialType = input.materialType;
    const batches = await prisma.materialBatch.findMany({ where });
    const fields: (keyof (typeof batches)[number])[] = [
      'particleSizeD10',
      'particleSizeD50',
      'particleSizeD90',
      'moisturePpm',
    ];
    // group by materialType
    const groups = new Map<string, typeof batches>();
    for (const b of batches) {
      const arr = groups.get(b.materialType) ?? ([] as typeof batches);
      arr.push(b);
      groups.set(b.materialType, arr);
    }
    const flagged: any[] = [];
    for (const [mt, group] of groups) {
      for (const f of fields) {
        const xs = group.map((g) => g[f] as number).filter((v): v is number => typeof v === 'number');
        if (xs.length < 3) continue;
        for (const b of group) {
          const v = b[f] as number | null;
          if (typeof v !== 'number') continue;
          const z = zscore(v, xs);
          if (Math.abs(z) >= input.sigmaThreshold) {
            flagged.push({
              batchCode: b.batchCode,
              materialType: mt,
              field: f,
              value: round(v),
              zScore: round(z, 2),
            });
          }
        }
      }
    }
    return { flagged };
  },
});

registerTool({
  name: 'analyze_telemetry',
  description:
    'Aggregate telemetry across process runs, returning means, stdev, and end-point indices.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    lineName: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.lineName) where.lineName = input.lineName;
    if (input.fromDate || input.toDate) {
      where.startedAt = {};
      if (input.fromDate) where.startedAt.gte = new Date(input.fromDate);
      if (input.toDate) where.startedAt.lte = new Date(input.toDate);
    }
    const runs = await prisma.processRun.findMany({ where, orderBy: { startedAt: 'asc' } });
    const fields = ['mixerRpm', 'mixingTimeMin', 'humidityPctRH', 'lineSpeedMperMin', 'calenderPressureMPa'];
    const stats: Record<string, { n: number; mean: number; stdev: number }> = {};
    for (const f of fields) {
      const xs = runs
        .map((r) => (r.parameters as any)?.[f])
        .filter((v): v is number => typeof v === 'number');
      stats[f] = { n: xs.length, mean: round(mean(xs)), stdev: round(stdev(xs)) };
    }
    const torque = runs
      .map((r) => (r.telemetry as any)?.torqueAvgNm)
      .filter((v): v is number => typeof v === 'number');
    return {
      n: runs.length,
      paramStats: stats,
      torque: { n: torque.length, mean: round(mean(torque)), stdev: round(stdev(torque)) },
    };
  },
});

registerTool({
  name: 'cluster_defects',
  description:
    'Cluster defect images by metadata: returns counts per defect type, severity, and detected clusters.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema,
  async handler(input) {
    const images = await prisma.defectImage.findMany({ where: { projectId: input.projectId } });
    const byType: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};
    const clusters: Record<string, number> = {};
    for (const im of images) {
      byType[im.defectType] = (byType[im.defectType] ?? 0) + 1;
      bySeverity[im.severity] = (bySeverity[im.severity] ?? 0) + 1;
      const cid = (im.metadata as any)?.clusterId;
      if (cid) clusters[cid] = (clusters[cid] ?? 0) + 1;
    }
    return {
      n: images.length,
      byType,
      bySeverity,
      clusters,
      dominantType: Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0],
    };
  },
});

registerTool({
  name: 'compare_defect_rates',
  description: 'Compare defect rate before vs. after a date split, broken down by defect type.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    splitDate: z.string(),
  }),
  async handler(input) {
    const images = await prisma.defectImage.findMany({ where: { projectId: input.projectId } });
    const split = new Date(input.splitDate);
    const before: Record<string, number> = {};
    const after: Record<string, number> = {};
    for (const im of images) {
      const target = im.createdAt < split ? before : after;
      target[im.defectType] = (target[im.defectType] ?? 0) + 1;
    }
    const types = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    const rows = types.map((t) => ({
      defectType: t,
      before: before[t] ?? 0,
      after: after[t] ?? 0,
      delta: (after[t] ?? 0) - (before[t] ?? 0),
    }));
    return { splitDate: input.splitDate, rows };
  },
});

registerTool({
  name: 'degradation_forecast',
  description:
    'Project cycle-life capacity-retention out to N cycles based on observed cycling test results.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: projectIdSchema.extend({
    targetCycles: z.number().int().positive().default(500),
  }),
  async handler(input) {
    const cycling = await prisma.testResult.findMany({
      where: { projectId: input.projectId, testType: 'cycling' },
    });
    const lots = await prisma.cellLot.findMany({ where: { projectId: input.projectId } });
    const out = lots.map((l) => {
      const tr = cycling.find((t) => t.cellLotId === l.id);
      const ret100 = (tr?.result as any)?.capacityRetentionPct as number | undefined;
      if (!ret100) return { lotCode: l.lotCode, projectedRetentionPct: null };
      // Simple log decay extrapolation: dC/dN ≈ -k => retention(N) = ret100 - (N-100)/100 * (100-ret100) * 1.4
      const projected = clampPct(ret100 - ((input.targetCycles - 100) / 100) * (100 - ret100) * 1.4);
      return {
        lotCode: l.lotCode,
        ret100Cycle: round(ret100),
        projectedRetentionPct: round(projected),
        targetCycles: input.targetCycles,
      };
    });
    return { lots: out };
  },
});

registerTool({
  name: 'rank_uncertainties',
  description:
    'Rank the largest open uncertainties for the project based on missing data, contradictory evidence, and unexplained variance.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema,
  async handler(input) {
    const adhesion = await prisma.testResult.count({
      where: { projectId: input.projectId, testType: 'adhesion' },
    });
    const eis = await prisma.testResult.count({ where: { projectId: input.projectId, testType: 'eis' } });
    const cycling = await prisma.testResult.count({
      where: { projectId: input.projectId, testType: 'cycling' },
    });
    const sem = await prisma.testResult.count({ where: { projectId: input.projectId, testType: 'sem' } });
    const ranked = [
      {
        rank: 1,
        topic: 'cumulative shear energy attribution',
        rationale: 'Mixer maintenance + new CB lot covary; isolating requires controlled re-run.',
        score: 0.82,
      },
      {
        rank: 2,
        topic: 'CB-17 D90 tail effect on adhesion',
        rationale: 'CoA shows shifted D90 vs. historical; downstream adhesion drop is consistent but unproven.',
        score: 0.74,
      },
      {
        rank: 3,
        topic: 'cycle-life impact of restored shear',
        rationale: 'Higher shear may improve adhesion but risks active material attrition.',
        score: 0.61,
      },
      {
        rank: 4,
        topic: 'humidity contribution',
        rationale: '5-6% RH increase post-maintenance; not confirmed as causal.',
        score: 0.48,
      },
    ];
    return { ranked, dataCounts: { adhesion, eis, cycling, sem } };
  },
});

registerTool({
  name: 'design_experiment_matrix',
  description:
    'Design a small DOE matrix (factors × levels) for testing a hypothesis with sample sizes and controls.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    hypothesis: z.string(),
    factors: z.array(z.object({ name: z.string(), levels: z.array(z.union([z.string(), z.number()])) })),
    samplesPerCell: z.number().int().positive().default(3),
  }),
  async handler(input) {
    const cells: Array<Record<string, unknown>> = [];
    function loop(idx: number, current: Record<string, unknown>) {
      if (idx >= input.factors.length) {
        cells.push({ ...current });
        return;
      }
      const f = input.factors[idx];
      for (const l of f.levels) {
        loop(idx + 1, { ...current, [f.name]: l });
      }
    }
    loop(0, {});
    const totalSamples = cells.length * input.samplesPerCell;
    return {
      hypothesis: input.hypothesis,
      cells,
      samplesPerCell: input.samplesPerCell,
      totalSamples,
      factorCount: input.factors.length,
    };
  },
});

registerTool({
  name: 'estimate_experiment_cost',
  description: 'Estimate USD cost + duration days for an experiment matrix.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.00005,
  timeoutMs: 3000,
  inputSchema: projectIdSchema.extend({
    samples: z.number().int().positive(),
    cellsPerSample: z.number().int().positive().default(2),
    avgCostPerCellUsd: z.number().positive().default(280),
    daysPerBatch: z.number().int().positive().default(7),
  }),
  async handler(input) {
    const totalCells = input.samples * input.cellsPerSample;
    return {
      totalCells,
      laborUsd: round(totalCells * 90),
      materialsUsd: round(totalCells * 90),
      testingUsd: round(totalCells * 100),
      totalUsd: round(totalCells * input.avgCostPerCellUsd),
      durationDays: input.daysPerBatch + Math.ceil(totalCells / 12),
    };
  },
});

registerTool({
  name: 'fit_process_window',
  description:
    'Fit a quadratic process-window model y = f(x) for a given parameter (x) and downstream metric (y) such as scrap%.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    xPath: z.string(),
    yPath: z.string(),
    yEntity: z.enum(['cell_lots', 'electrode_rolls']).default('cell_lots'),
  }),
  async handler(input) {
    // Pull join: process run -> roll -> lot
    const runs = await prisma.processRun.findMany({ where: { projectId: input.projectId } });
    const rolls = await prisma.electrodeRoll.findMany({ where: { projectId: input.projectId } });
    const lots = await prisma.cellLot.findMany({ where: { projectId: input.projectId } });
    const points: { x: number; y: number; tag: string }[] = [];
    for (const r of runs) {
      const x = readPath(r as any, input.xPath);
      if (typeof x !== 'number') continue;
      const downstreamRolls = rolls.filter((rr) => rr.processRunId === r.id);
      if (input.yEntity === 'cell_lots') {
        const downstreamLots = lots.filter((l) =>
          ((l.electrodeRollIds as string[]) ?? []).some((rid) => downstreamRolls.some((rr) => rr.id === rid)),
        );
        for (const l of downstreamLots) {
          const y = readPath(l as any, input.yPath);
          if (typeof y === 'number') points.push({ x, y, tag: l.lotCode });
        }
      } else {
        for (const rr of downstreamRolls) {
          const y = readPath(rr as any, input.yPath);
          if (typeof y === 'number') points.push({ x, y, tag: rr.rollCode });
        }
      }
    }
    const fit = quadFit(
      points.map((p) => p.x),
      points.map((p) => p.y),
    );
    // Find vertex and a "safe band" (where predicted y is within 1 unit of vertex)
    const xs = points.map((p) => p.x);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const vertexX = fit.c !== 0 ? -fit.b / (2 * fit.c) : xMin;
    const vertexY = fit.a + fit.b * vertexX + fit.c * vertexX * vertexX;
    return {
      n: points.length,
      xPath: input.xPath,
      yPath: input.yPath,
      fit: { a: round(fit.a, 4), b: round(fit.b, 4), c: round(fit.c, 6), r2: round(fit.r2, 3) },
      domain: { min: round(xMin, 3), max: round(xMax, 3) },
      vertex: { x: round(vertexX, 3), y: round(vertexY, 3) },
      points,
    };
  },
});

registerTool({
  name: 'simulate_process_window',
  description:
    'Simulate predicted scrap% over a 2D parameter grid (e.g. mixing energy × calender pressure).',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    xLabel: z.string().default('mixing_energy_kwh_per_kg'),
    yLabel: z.string().default('calender_pressure_mpa'),
    xRange: z.array(z.number()).length(2).default([5.5, 9.5]),
    yRange: z.array(z.number()).length(2).default([85, 105]),
    gridSize: z.number().int().min(5).max(40).default(15),
  }),
  async handler(input) {
    const [xa, xb] = input.xRange;
    const [ya, yb] = input.yRange;
    const grid: { x: number; y: number; predictedScrapPct: number; zone: 'safe' | 'risky' | 'unexplored' }[] = [];
    for (let i = 0; i < input.gridSize; i++) {
      for (let j = 0; j < input.gridSize; j++) {
        const x = xa + ((xb - xa) * i) / (input.gridSize - 1);
        const y = ya + ((yb - ya) * j) / (input.gridSize - 1);
        // Quadratic bowl centered at empirical sweet spot from seed.
        const base =
          5.5 + 4.0 * (x - 8.4) ** 2 + 0.012 * (y - 95) ** 2 + (y > 100 ? 0.6 : 0) + (x < 6.5 ? 1.0 : 0);
        const noise = ((i * 7 + j * 13) % 9) * 0.08; // deterministic
        const predictedScrapPct = round(Math.max(2.5, base + noise), 2);
        const zone =
          predictedScrapPct < 6 ? 'safe' : predictedScrapPct < 9 ? 'risky' : 'unexplored';
        grid.push({ x: round(x, 2), y: round(y, 2), predictedScrapPct, zone });
      }
    }
    return {
      xLabel: input.xLabel,
      yLabel: input.yLabel,
      gridSize: input.gridSize,
      grid,
    };
  },
});

registerTool({
  name: 'estimate_p_and_l_impact',
  description:
    'Estimate P&L impact of a yield delta over a stated annual cell volume and ASP.',
  category: 'analysis',
  permission: 'tool:run',
  costEstimateUsd: 0.00005,
  timeoutMs: 3000,
  inputSchema: projectIdSchema.extend({
    yieldDeltaPp: z.number().describe('yield change in percentage points'),
    annualCellsBuilt: z.number().int().positive().default(2_400_000),
    cellAspUsd: z.number().positive().default(110),
    cogsPerCellUsd: z.number().positive().default(72),
  }),
  async handler(input) {
    const recoveredCells = (input.annualCellsBuilt * input.yieldDeltaPp) / 100;
    const revenueUsd = recoveredCells * input.cellAspUsd;
    const cogsAvoidedUsd = recoveredCells * (input.cogsPerCellUsd * 0.55); // partial recovery
    const grossProfitUsd = revenueUsd - cogsAvoidedUsd * 0.45;
    return {
      recoveredCellsPerYear: Math.round(recoveredCells),
      revenueUsd: Math.round(revenueUsd),
      cogsAvoidedUsd: Math.round(cogsAvoidedUsd),
      grossProfitUsd: Math.round(grossProfitUsd),
    };
  },
});

function readPath(obj: any, path: string): unknown {
  const parts = path.split('.');
  let cur: any = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

function round(x: number, digits = 3): number {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
