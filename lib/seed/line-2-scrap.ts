/**
 * Deterministic seed for the "Dry Electrode Scale-Up / Line 2" demo.
 *
 * The seed produces:
 *   - 1 organization, 4 users (admin/engineer/reviewer/viewer)
 *   - 1 project: "Dry Electrode Scale-Up / Line 2"
 *   - 5 material batches (PTFE-204, CB-17 with shifted D90 tail, GR-882, SI-042, NMC-811-59)
 *   - 12 process runs spanning the mixer-maintenance event on day 7
 *   - 8 electrode rolls (different porosity/adhesion/defect rates)
 *   - 6 cell lots (yield variation, formation results, EIS, 100-cycle screen)
 *   - 30 test results
 *   - 20 defect images / placeholder rows
 *   - 4 field outcomes / warranty-style records
 *
 * The seed is sized so the agents can correctly converge on:
 *   reduced cumulative shear energy after mixer maintenance + CB-17 D90 tail shift
 *   -> adhesion drop -> delamination -> impedance rise -> 8pp scrap increase.
 */

import { CellFormat, MaterialType, ProcessType, FieldOutcomeType, TestType } from '@prisma/client';
import { makeRng, gauss } from './rng';

export const SEED = 42;
export const MAINTENANCE_DAY = 7; // day index 0..13
export const TOTAL_DAYS = 14;

export interface SeedMaterialBatch {
  supplier: string;
  materialType: MaterialType;
  batchCode: string;
  receivedAt: Date;
  coa: Record<string, unknown>;
  particleSizeD10: number | null;
  particleSizeD50: number | null;
  particleSizeD90: number | null;
  moisturePpm: number | null;
  impurityProfile: Record<string, unknown>;
  notes: string;
}

export interface SeedProcessRun {
  lineName: string;
  runCode: string;
  processType: ProcessType;
  materialBatchCodes: string[];
  startedAt: Date;
  endedAt: Date;
  parameters: Record<string, unknown>;
  telemetry: Record<string, unknown>;
  operator: string;
  machineId: string;
  notes: string;
}

export interface SeedElectrodeRoll {
  rollCode: string;
  processRunCode: string;
  formulation: Record<string, unknown>;
  thicknessMean: number;
  thicknessStd: number;
  porosity: number;
  adhesionNPerM: number;
  loadingMgCm2: number;
  defectRate: number;
  notes: string;
}

export interface SeedCellLot {
  lotCode: string;
  rollCodes: string[];
  cellFormat: CellFormat;
  buildDate: Date;
  formationProtocol: Record<string, unknown>;
  testSummary: Record<string, unknown>;
  yieldPercent: number;
  scrapPercent: number;
  topFailureModes: string[];
  notes: string;
}

export interface SeedTestResult {
  cellLotCode?: string;
  electrodeRollCode?: string;
  testType: TestType;
  result: Record<string, unknown>;
  passFail: boolean | null;
}

export interface SeedDefectImage {
  processRunCode?: string;
  electrodeRollCode?: string;
  cellLotCode?: string;
  imageUrl: string;
  defectType: string;
  severity: string;
  metadata: Record<string, unknown>;
}

export interface SeedFieldOutcome {
  cellLotCode: string;
  outcomeType: FieldOutcomeType;
  description: string;
  metadata: Record<string, unknown>;
}

export interface SeedDataset {
  organization: { name: string; industry: string };
  users: { name: string; email: string; role: 'admin' | 'engineer' | 'reviewer' | 'viewer' }[];
  project: { name: string; description: string };
  materialBatches: SeedMaterialBatch[];
  processRuns: SeedProcessRun[];
  electrodeRolls: SeedElectrodeRoll[];
  cellLots: SeedCellLot[];
  testResults: SeedTestResult[];
  defectImages: SeedDefectImage[];
  fieldOutcomes: SeedFieldOutcome[];
}

const baseDate = new Date('2026-04-01T00:00:00.000Z');
function dayOffset(days: number, hours = 8): Date {
  return new Date(baseDate.getTime() + days * 86_400_000 + hours * 3_600_000);
}

export function buildSeed(): SeedDataset {
  const rng = makeRng(SEED);

  // ----- Material batches ------------------------------------------------
  const materialBatches: SeedMaterialBatch[] = [
    {
      supplier: 'PolyFluor Industries',
      materialType: MaterialType.binder,
      batchCode: 'PTFE-204',
      receivedAt: dayOffset(-3),
      coa: {
        molecularWeightKgMol: 880,
        meltFlowIndexGPer10Min: 0.5,
        ash: 'ND',
        lotPurity: 99.6,
      },
      particleSizeD10: 12,
      particleSizeD50: 28,
      particleSizeD90: 65,
      moisturePpm: 28,
      impurityProfile: { Fe: '<5ppm', Ni: '<2ppm', Cu: '<1ppm' },
      notes: 'Standard release; CoA within historical ±1σ. Used in all dry-electrode runs.',
    },
    {
      supplier: 'Black Carbon Co.',
      materialType: MaterialType.carbon_black,
      batchCode: 'CB-17',
      receivedAt: dayOffset(MAINTENANCE_DAY - 1),
      coa: {
        BETSurfaceAreaM2G: 64,
        OAN_DBPCm3Per100g: 165,
        ashPct: 0.04,
        ironPpm: 12,
      },
      // The crux: D90 tail shifted high vs. prior CB lot
      particleSizeD10: 38,
      particleSizeD50: 55,
      particleSizeD90: 138, // historical lots cluster ~95-105
      moisturePpm: 410,
      impurityProfile: { S: '<50ppm', Fe: '12ppm', Cl: '<10ppm' },
      notes:
        'Tail-end agglomerates noted on incoming SEM. D90 tracks ~30% higher than prior CB lots; flagged for follow-up but not held.',
    },
    {
      supplier: 'AnodePure GmbH',
      materialType: MaterialType.graphite,
      batchCode: 'GR-882',
      receivedAt: dayOffset(-5),
      coa: {
        BETSurfaceAreaM2G: 1.4,
        tapDensityGPerCm3: 1.05,
        firstCycleEfficiencyPct: 92.4,
        capacityMAhG: 357,
      },
      particleSizeD10: 8,
      particleSizeD50: 18,
      particleSizeD90: 32,
      moisturePpm: 80,
      impurityProfile: { Fe: '<3ppm', S: '<10ppm' },
      notes: 'Standard lot. No exceptions.',
    },
    {
      supplier: 'NanoSi Materials',
      materialType: MaterialType.silicon,
      batchCode: 'SI-042',
      receivedAt: dayOffset(-2),
      coa: {
        d50Nm: 110,
        BETSurfaceAreaM2G: 22,
        oxygenPct: 8.5,
      },
      particleSizeD10: 0.06,
      particleSizeD50: 0.11,
      particleSizeD90: 0.21,
      moisturePpm: 220,
      impurityProfile: { Fe: '<5ppm', Cl: '<5ppm' },
      notes: 'Nano-Si blend at 6% loading. Within spec.',
    },
    {
      supplier: 'CoMaster Chemistries',
      materialType: MaterialType.cathode_powder,
      batchCode: 'NMC-811-59',
      receivedAt: dayOffset(-1),
      coa: {
        Ni: 0.806,
        Mn: 0.097,
        Co: 0.097,
        residualLiOHPpm: 320,
        d50um: 11,
      },
      particleSizeD10: 4.5,
      particleSizeD50: 11,
      particleSizeD90: 22,
      moisturePpm: 90,
      impurityProfile: { residualLiOHPpm: 320, S: '<200ppm' },
      notes: 'Single-crystal NMC811. Within historical envelope.',
    },
  ];

  // ----- Process runs ----------------------------------------------------
  // 12 mixing/dry_electrode runs, days 0..13. Maintenance on day 7.
  // Pre-maintenance: cumulative shear energy ~ 8.6 +/- 0.3 (kWh/kg-equivalent units)
  // Post-maintenance: ~ 6.4 +/- 0.4 due to shorter mixing time + slightly lower RPM
  // Humidity nudges up post-maintenance.
  const processRuns: SeedProcessRun[] = [];
  for (let i = 0; i < 12; i++) {
    const day = Math.floor((i / 12) * (TOTAL_DAYS - 1));
    const post = day >= MAINTENANCE_DAY;
    const mixerRpm = post ? 1700 + gauss(rng, 0, 25) : 1820 + gauss(rng, 0, 18);
    const mixingTimeMin = post ? 22 + gauss(rng, 0, 1.4) : 28 + gauss(rng, 0, 1.0);
    const torqueAvgNm = post ? 6.4 + gauss(rng, 0, 0.35) : 8.6 + gauss(rng, 0, 0.28);
    const cumulativeShearKwhPerKg =
      (mixerRpm * mixingTimeMin * torqueAvgNm) / 600_000; // arbitrary normalization
    const humidityPctRH = post ? 24 + gauss(rng, 0, 1.8) : 18 + gauss(rng, 0, 1.4);
    const lineSpeedMperMin = 12 + gauss(rng, 0, 0.4);
    const calenderPressureMPa = 95 + gauss(rng, 0, 3);
    const torqueProfile = Array.from({ length: 30 }, (_, k) => {
      const tMin = (k * mixingTimeMin) / 29;
      const ramp = Math.min(1, tMin / 4);
      return Number(((torqueAvgNm * (0.6 + 0.4 * ramp)) + gauss(rng, 0, 0.18)).toFixed(3));
    });

    processRuns.push({
      lineName: 'Line 2',
      runCode: `L2-DE-${String(i + 1).padStart(3, '0')}`,
      processType: ProcessType.dry_electrode,
      materialBatchCodes: post
        ? ['PTFE-204', 'CB-17', 'GR-882']
        : ['PTFE-204', 'GR-882'],
      startedAt: dayOffset(day, 8),
      endedAt: dayOffset(day, 8 + Math.ceil(mixingTimeMin / 60)),
      parameters: {
        mixerRpm: Number(mixerRpm.toFixed(1)),
        mixingTimeMin: Number(mixingTimeMin.toFixed(2)),
        humidityPctRH: Number(humidityPctRH.toFixed(2)),
        lineSpeedMperMin: Number(lineSpeedMperMin.toFixed(2)),
        calenderPressureMPa: Number(calenderPressureMPa.toFixed(2)),
        binderPct: 3.0,
        carbonBlackPct: 1.5,
        graphitePct: 95.5,
        chamberTempC: post ? 24.5 : 24.0,
      },
      telemetry: {
        torqueAvgNm: Number(torqueAvgNm.toFixed(3)),
        torqueProfile,
        cumulativeShearKwhPerKg: Number(cumulativeShearKwhPerKg.toFixed(4)),
        peakTorqueNm: Number((torqueAvgNm + 1.4 + gauss(rng, 0, 0.2)).toFixed(2)),
        endpointMixIndex: post
          ? Number((0.78 + gauss(rng, 0, 0.04)).toFixed(3))
          : Number((0.92 + gauss(rng, 0, 0.03)).toFixed(3)),
        ambientHumidityPctRH: Number((humidityPctRH + gauss(rng, 0, 0.6)).toFixed(2)),
      },
      operator: post ? 'M. Patel' : 'J. Carter',
      machineId: 'MX-04',
      notes: post
        ? 'Post-maintenance run. Mixer commissioned with new gearbox seals on day 7. New CB lot CB-17 introduced same day.'
        : 'Baseline run, prior to scheduled mixer maintenance.',
    });
  }

  // ----- Electrode rolls -------------------------------------------------
  // 8 rolls, 4 pre-maintenance, 4 post-maintenance.
  // Adhesion drops, defect rate climbs post-maintenance.
  const electrodeRolls: SeedElectrodeRoll[] = [];
  const rollSourceRuns = ['L2-DE-002', 'L2-DE-004', 'L2-DE-005', 'L2-DE-006', 'L2-DE-008', 'L2-DE-009', 'L2-DE-010', 'L2-DE-012'];
  rollSourceRuns.forEach((runCode, i) => {
    const post = i >= 4;
    const adhesion = post ? 165 + gauss(rng, 0, 14) : 245 + gauss(rng, 0, 12); // N/m
    const porosity = post ? 0.34 + gauss(rng, 0, 0.012) : 0.31 + gauss(rng, 0, 0.008);
    const defectRate = post ? 0.062 + gauss(rng, 0, 0.012) : 0.018 + gauss(rng, 0, 0.005);
    electrodeRolls.push({
      rollCode: `ER-${String(i + 101).padStart(3, '0')}`,
      processRunCode: runCode,
      formulation: { binderPct: 3.0, carbonBlackPct: 1.5, graphitePct: 95.5 },
      thicknessMean: Number((78 + gauss(rng, 0, 1.4)).toFixed(2)),
      thicknessStd: Number((1.2 + Math.abs(gauss(rng, 0, 0.2))).toFixed(2)),
      porosity: Number(porosity.toFixed(4)),
      adhesionNPerM: Number(Math.max(60, adhesion).toFixed(1)),
      loadingMgCm2: Number((11.6 + gauss(rng, 0, 0.18)).toFixed(2)),
      defectRate: Number(Math.max(0.002, defectRate).toFixed(4)),
      notes: post
        ? 'Visual delamination on edges; periodic streak defects matching mix endpoint variability.'
        : 'Within spec; routine release.',
    });
  });

  // ----- Cell lots -------------------------------------------------------
  const cellLots: SeedCellLot[] = [];
  const cellLotConfigs: Array<{
    lotCode: string;
    rolls: string[];
    cellFormat: CellFormat;
    day: number;
    yieldPercent: number;
    scrapPercent: number;
    failureModes: string[];
    impedanceMOhm: number;
    capacityMAh: number;
    notes: string;
  }> = [
    {
      lotCode: 'CL-PRE-01',
      rolls: ['ER-101', 'ER-102'],
      cellFormat: CellFormat.cylindrical_4680,
      day: 2,
      yieldPercent: 93.8,
      scrapPercent: 6.2,
      failureModes: ['low_initial_capacity', 'tab_weld_minor'],
      impedanceMOhm: 14.6,
      capacityMAh: 24500,
      notes: 'Baseline pre-maintenance lot.',
    },
    {
      lotCode: 'CL-PRE-02',
      rolls: ['ER-103', 'ER-104'],
      cellFormat: CellFormat.cylindrical_4680,
      day: 5,
      yieldPercent: 93.5,
      scrapPercent: 6.5,
      failureModes: ['low_initial_capacity'],
      impedanceMOhm: 14.9,
      capacityMAh: 24450,
      notes: 'Baseline pre-maintenance lot.',
    },
    {
      lotCode: 'CL-PRE-03',
      rolls: ['ER-104'],
      cellFormat: CellFormat.cylindrical_4680,
      day: 6,
      yieldPercent: 94.1,
      scrapPercent: 5.9,
      failureModes: ['cosmetic_pouch'],
      impedanceMOhm: 14.5,
      capacityMAh: 24600,
      notes: 'Last lot before maintenance.',
    },
    {
      lotCode: 'CL-POST-01',
      rolls: ['ER-105', 'ER-106'],
      cellFormat: CellFormat.cylindrical_4680,
      day: 8,
      yieldPercent: 88.4,
      scrapPercent: 11.6,
      failureModes: ['delamination', 'high_impedance', 'low_initial_capacity'],
      impedanceMOhm: 18.8,
      capacityMAh: 24050,
      notes: 'First post-maintenance lot. Scrap up. Several delamination IRs.',
    },
    {
      lotCode: 'CL-POST-02',
      rolls: ['ER-107', 'ER-108'],
      cellFormat: CellFormat.cylindrical_4680,
      day: 11,
      yieldPercent: 85.9,
      scrapPercent: 14.1,
      failureModes: ['delamination', 'high_impedance', 'tab_weld_minor', 'short_circuit_low'],
      impedanceMOhm: 19.6,
      capacityMAh: 23900,
      notes: 'Continued elevated scrap; delamination dominates.',
    },
    {
      lotCode: 'CL-POST-03',
      rolls: ['ER-108'],
      cellFormat: CellFormat.cylindrical_4680,
      day: 13,
      yieldPercent: 86.5,
      scrapPercent: 13.5,
      failureModes: ['delamination', 'high_impedance'],
      impedanceMOhm: 19.4,
      capacityMAh: 23950,
      notes: 'Trend continues; bulk of scrap from delamination during stacking.',
    },
  ];
  for (const cfg of cellLotConfigs) {
    cellLots.push({
      lotCode: cfg.lotCode,
      rollCodes: cfg.rolls,
      cellFormat: cfg.cellFormat,
      buildDate: dayOffset(cfg.day),
      formationProtocol: {
        steps: [
          { name: 'pre-cycle rest', durationH: 8 },
          { name: 'CCCV charge', cRate: 0.05, vMaxV: 4.2 },
          { name: 'rest', durationH: 1 },
          { name: 'discharge', cRate: 0.05, vMinV: 2.5 },
        ],
        cycles: 3,
      },
      testSummary: {
        avgImpedanceMOhm: cfg.impedanceMOhm,
        avgCapacityMAh: cfg.capacityMAh,
        coulombicEfficiencyPct: cfg.scrapPercent > 10 ? 90.4 : 92.6,
      },
      yieldPercent: cfg.yieldPercent,
      scrapPercent: cfg.scrapPercent,
      topFailureModes: cfg.failureModes,
      notes: cfg.notes,
    });
  }

  // ----- Test results ----------------------------------------------------
  const testResults: SeedTestResult[] = [];
  // Adhesion tests, one per roll
  for (const roll of electrodeRolls) {
    testResults.push({
      electrodeRollCode: roll.rollCode,
      testType: TestType.adhesion,
      result: { adhesionNPerM: roll.adhesionNPerM, threshold: 200 },
      passFail: roll.adhesionNPerM >= 200,
    });
  }
  // EIS tests, two per cell lot
  for (const lot of cellLots) {
    const baseImp = (lot.testSummary as any).avgImpedanceMOhm as number;
    for (let k = 0; k < 2; k++) {
      const imp = baseImp + gauss(rng, 0, 0.4);
      testResults.push({
        cellLotCode: lot.lotCode,
        testType: TestType.eis,
        result: { impedanceMOhm: Number(imp.toFixed(2)), thresholdMOhm: 16.5 },
        passFail: imp <= 16.5,
      });
    }
  }
  // Cycling at C/3 to 100 cycles, one per lot
  for (const lot of cellLots) {
    const post = lot.lotCode.startsWith('CL-POST');
    const retention = post ? 0.91 + gauss(rng, 0, 0.012) : 0.945 + gauss(rng, 0, 0.008);
    testResults.push({
      cellLotCode: lot.lotCode,
      testType: TestType.cycling,
      result: {
        cycles: 100,
        capacityRetentionPct: Number((retention * 100).toFixed(2)),
        thresholdPct: 92,
        protocol: 'C/3 25C 100 cycles',
      },
      passFail: retention * 100 >= 92,
    });
  }
  // Capacity at C/10, one per lot
  for (const lot of cellLots) {
    const cap = (lot.testSummary as any).avgCapacityMAh as number;
    testResults.push({
      cellLotCode: lot.lotCode,
      testType: TestType.capacity,
      result: { capacityMAh: cap, thresholdMAh: 24000 },
      passFail: cap >= 24000,
    });
  }
  // SEM image cluster results — 2 per post-maint roll
  for (const roll of electrodeRolls.slice(4)) {
    for (let k = 0; k < 2; k++) {
      testResults.push({
        electrodeRollCode: roll.rollCode,
        testType: TestType.sem,
        result: {
          observation: 'agglomerated CB clusters >5um at 0.6% area coverage',
          severity: 'medium',
        },
        passFail: false,
      });
    }
  }

  // ----- Defect images (placeholder URLs) --------------------------------
  const defectImages: SeedDefectImage[] = [];
  const defectTypes = [
    'delamination',
    'edge_crack',
    'streak',
    'pinhole',
    'cb_agglomerate',
    'thickness_drift',
  ];
  for (let i = 0; i < 20; i++) {
    const post = i >= 6;
    const roll = electrodeRolls[Math.min(i % electrodeRolls.length, electrodeRolls.length - 1)];
    const defectType = post
      ? defectTypes[i % 4] // delamination, edge_crack, streak, pinhole
      : defectTypes[(i % 2) + 4]; // cb_agglomerate, thickness_drift
    defectImages.push({
      processRunCode: roll.processRunCode,
      electrodeRollCode: roll.rollCode,
      imageUrl: `placeholder://defect/${i + 1}`,
      defectType,
      severity: post ? (i % 3 === 0 ? 'high' : 'medium') : 'low',
      metadata: {
        widthPx: 1024,
        heightPx: 1024,
        capturedAt: dayOffset(i, 12).toISOString(),
        clusterId: post && defectType === 'delamination' ? 'DEL-A' : null,
      },
    });
  }

  // ----- Field outcomes (warranty-style) --------------------------------
  const fieldOutcomes: SeedFieldOutcome[] = [
    {
      cellLotCode: 'CL-POST-01',
      outcomeType: FieldOutcomeType.warranty,
      description:
        'Three field returns within 90 days from EV pilot fleet. Teardown shows electrode delamination near tab interface.',
      metadata: {
        units: 3,
        rmaIds: ['RMA-2026-1042', 'RMA-2026-1051', 'RMA-2026-1077'],
        teardownNotes: 'delamination + Li-plating signature',
      },
    },
    {
      cellLotCode: 'CL-POST-02',
      outcomeType: FieldOutcomeType.field_failure,
      description:
        'Single thermal incident in test fleet at 1.2C charge after 350 cycles. Root cause TBD; correlated with high-impedance lot.',
      metadata: { units: 1, severity: 'high' },
    },
    {
      cellLotCode: 'CL-PRE-01',
      outcomeType: FieldOutcomeType.normal,
      description: 'No reportable field events.',
      metadata: { units: 0 },
    },
    {
      cellLotCode: 'CL-PRE-02',
      outcomeType: FieldOutcomeType.normal,
      description: 'No reportable field events.',
      metadata: { units: 0 },
    },
  ];

  return {
    organization: { name: 'Helios Cell', industry: 'Battery Manufacturing' },
    users: [
      { name: 'Demo Engineer', email: 'demo@materials.ai', role: 'engineer' },
      { name: 'Avery Admin', email: 'admin@materials.ai', role: 'admin' },
      { name: 'Riley Reviewer', email: 'reviewer@materials.ai', role: 'reviewer' },
      { name: 'Vince Viewer', email: 'viewer@materials.ai', role: 'viewer' },
    ],
    project: {
      name: 'Dry Electrode Scale-Up / Line 2',
      description:
        'Scale-up of dry-electrode 4680 cathode build on Line 2. Tracking yield, scrap, defect rate, formation EIS, and 100-cycle screen.',
    },
    materialBatches,
    processRuns,
    electrodeRolls,
    cellLots,
    testResults,
    defectImages,
    fieldOutcomes,
  };
}

export function summarizeSeed(seed: SeedDataset) {
  const preRuns = seed.processRuns.slice(0, 6);
  const postRuns = seed.processRuns.slice(6);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanShearPre = avg(preRuns.map((r) => (r.telemetry as any).cumulativeShearKwhPerKg as number));
  const meanShearPost = avg(postRuns.map((r) => (r.telemetry as any).cumulativeShearKwhPerKg as number));
  const meanAdhPre = avg(seed.electrodeRolls.slice(0, 4).map((r) => r.adhesionNPerM));
  const meanAdhPost = avg(seed.electrodeRolls.slice(4).map((r) => r.adhesionNPerM));
  const scrapPre = avg(seed.cellLots.slice(0, 3).map((l) => l.scrapPercent));
  const scrapPost = avg(seed.cellLots.slice(3).map((l) => l.scrapPercent));
  return {
    meanShearPre: Number(meanShearPre.toFixed(3)),
    meanShearPost: Number(meanShearPost.toFixed(3)),
    meanAdhPre: Number(meanAdhPre.toFixed(1)),
    meanAdhPost: Number(meanAdhPost.toFixed(1)),
    scrapPre: Number(scrapPre.toFixed(2)),
    scrapPost: Number(scrapPost.toFixed(2)),
  };
}
