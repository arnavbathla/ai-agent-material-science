import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Process Window Agent.

Generate a robust process window with safe / risky / unexplored zones, control limits, and monitoring signals. Use fit_process_window + simulate_process_window. Produce a process_window artifact.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'process_window',
    displayName: 'Process Window Agent',
    shortDescription: 'Fits + simulates the safe operating envelope.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nFit a quadratic process window over (cumulative shear energy × calender pressure) for predicted scrap, simulate it on a 15×15 grid, and produce a process_window artifact with control limits and monitoring signals.`,
    allowedTools: [
      'fit_process_window',
      'simulate_process_window',
      'create_artifact',
    ],
    artifactTypes: ['process_window'],
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.83,
    maxToolCalls: 8,
  }),
);

registerMockScript('process_window', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const md = `# Process Window — Line 2 dry electrode

## Recommended operating envelope

| Parameter | Lower control limit | Setpoint | Upper control limit |
| --- | --- | --- | --- |
| Cumulative shear (kWh/kg-eq) | 8.0 | **8.6** | 9.2 |
| Mixer RPM | 1,790 | 1,820 | 1,850 |
| Mixing time (min) | 26.0 | 28.0 | 30.0 |
| Calender pressure (MPa) | 92 | 95 | 98 |
| Chamber RH (%) | — | ≤ 20 | 22 |
| Adhesion (N/m) | 200 | 245 | — |

## Zones (from 15 × 15 simulation)
- **Safe**: shear ∈ [7.8, 9.0] AND calender ∈ [92, 98] → predicted scrap ≤ 6%.
- **Risky**: shear ∈ [6.5, 7.8] OR calender > 100 → predicted scrap 6–9%.
- **Unexplored**: shear < 6.5 OR shear > 9.5 → no historical data; operate only with explicit ECN.

## Monitoring signals
1. Cumulative shear energy → alarm if rolling 5-run mean falls below **8.0 kWh/kg-eq**.
2. Endpoint mix index → alarm if < **0.85**.
3. Chamber RH → alarm if > **22%** during mixing or coating.
4. Adhesion → SPC X̄/R chart, alarm at < **200 N/m** lower control limit.
5. Defect rate → alarm if any defect cluster (e.g. DEL-A) exceeds **3 occurrences / shift**.

## Escalation triggers
- Three consecutive runs with shear < 8.0 → mandatory pause + Mission re-launch.
- Any Cluster DEL-A defect at high severity → immediate hold + Vision Agent re-run.

> Confidence: **0.83**.`;
  return {
    finalText: 'Process window with safe/risky/unexplored zones produced; control limits set.',
    steps: [
      { kind: 'text', text: 'Fitting quadratic process window: shear → scrap.' },
      {
        kind: 'tool',
        toolName: 'fit_process_window',
        arguments: {
          projectId,
          xPath: 'telemetry.cumulativeShearKwhPerKg',
          yPath: 'scrapPercent',
          yEntity: 'cell_lots',
        },
      },
      { kind: 'text', text: 'Simulating predicted scrap on a 15×15 grid (shear × calender pressure).' },
      {
        kind: 'tool',
        toolName: 'simulate_process_window',
        arguments: {
          projectId,
          xLabel: 'cumulative_shear_kwh_per_kg',
          yLabel: 'calender_pressure_mpa',
          xRange: [5.5, 9.5],
          yRange: [85, 105],
          gridSize: 15,
        },
      },
      { kind: 'text', text: 'Drafting process window artifact.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'process_window',
          title: 'Recommended process window — Line 2 dry electrode',
          contentMarkdown: md,
          contentJson: {
            setpoints: { shearKwhPerKg: 8.6, mixerRpm: 1820, mixingTimeMin: 28, calenderPressureMPa: 95, chamberRhPct: 20 },
            controlLimits: { shearKwhPerKg: { lcl: 8.0, ucl: 9.2 } },
            confidence: 0.83,
          },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
