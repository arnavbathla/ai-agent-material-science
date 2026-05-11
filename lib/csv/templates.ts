export type CsvEntity = 'material_batches' | 'process_runs' | 'cell_lots' | 'test_results';

export const CSV_TEMPLATES: Record<CsvEntity, { fields: string[]; example: string[]; description: string }> = {
  material_batches: {
    description: 'One row per incoming material batch. CoA fields are optional JSON.',
    fields: [
      'batchCode',
      'supplier',
      'materialType',
      'receivedAt',
      'particleSizeD10',
      'particleSizeD50',
      'particleSizeD90',
      'moisturePpm',
      'notes',
    ],
    example: [
      'CB-18',
      'Black Carbon Co.',
      'carbon_black',
      '2026-04-15T08:00:00Z',
      '38',
      '55',
      '102',
      '380',
      'Replacement for CB-17',
    ],
  },
  process_runs: {
    description: 'One row per process run. Telemetry/parameters as flat columns.',
    fields: [
      'runCode',
      'lineName',
      'processType',
      'startedAt',
      'endedAt',
      'operator',
      'machineId',
      'mixerRpm',
      'mixingTimeMin',
      'humidityPctRH',
      'calenderPressureMPa',
      'cumulativeShearKwhPerKg',
      'notes',
    ],
    example: [
      'L2-DE-013',
      'Line 2',
      'dry_electrode',
      '2026-04-16T08:00:00Z',
      '2026-04-16T09:00:00Z',
      'M. Patel',
      'MX-04',
      '1820',
      '28',
      '20',
      '95',
      '8.6',
      'First run on replacement CB lot',
    ],
  },
  cell_lots: {
    description: 'One row per cell lot. Failure modes are pipe-delimited.',
    fields: [
      'lotCode',
      'cellFormat',
      'buildDate',
      'yieldPercent',
      'scrapPercent',
      'avgImpedanceMOhm',
      'avgCapacityMAh',
      'topFailureModes',
      'notes',
    ],
    example: [
      'CL-POST-04',
      'cylindrical_4680',
      '2026-04-17T00:00:00Z',
      '92.4',
      '7.6',
      '15.1',
      '24450',
      'low_initial_capacity',
      'First lot built on tightened process window',
    ],
  },
  test_results: {
    description: 'One row per test result. Result fields collapse into JSON.',
    fields: [
      'lotCode',
      'rollCode',
      'testType',
      'passFail',
      'metricName',
      'metricValue',
      'thresholdValue',
    ],
    example: ['CL-POST-04', '', 'eis', 'true', 'impedanceMOhm', '15.1', '16.5'],
  },
};

export function csvTemplate(entity: CsvEntity): string {
  const t = CSV_TEMPLATES[entity];
  return `${t.fields.join(',')}\n${t.example.map((v) => csvEscape(v)).join(',')}\n`;
}

export function csvEscape(s: string): string {
  if (s == null) return '';
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
