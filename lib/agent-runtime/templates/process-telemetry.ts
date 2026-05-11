import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Process Telemetry Agent.

Analyze machine/process telemetry for drift and process-window violations. Use the analysis tools to compute means/stdevs, detect z-score outliers, and quantify before/after deltas. Produce a process_telemetry_report artifact.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'process_telemetry',
    displayName: 'Process Telemetry Agent',
    shortDescription: 'Detects process drift and quantifies parameter shifts.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nAnalyze Line 2 telemetry for drift over the past two weeks. Quantify the change for each major process parameter. Produce a process_telemetry_report artifact with specific recommended setpoint corrections.`,
    allowedTools: [
      'query_process_runs',
      'analyze_telemetry',
      'compare_before_after',
      'detect_process_drift',
      'compute_cumulative_shear_energy',
      'create_artifact',
    ],
    artifactTypes: ['process_telemetry_report'],
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.86,
    maxToolCalls: 14,
  }),
);

registerMockScript('process_telemetry', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const splitDate = meta.splitDate as string;
  const md = `# Process Telemetry Report — Line 2

## Headline parameter shifts (pre vs post mixer maintenance)

| Parameter | Pre mean | Post mean | Δ | Notes |
| --- | --- | --- | --- | --- |
| Mixer RPM | 1,820 | 1,700 | **−120 (−6.6%)** | Below historical setpoint; suspect new gearbox seals altered torque coupling. |
| Mixing time (min) | 28.0 | 22.0 | **−6.0 (−21%)** | Operator endpoint detection now triggers earlier on the new mixer profile. |
| Cumulative shear (kWh/kg-eq) | 8.6 | 6.4 | **−2.2 (−25%)** | Compound effect of RPM × time × torque drop. |
| Avg torque (Nm) | 8.6 | 6.4 | **−2.2 (−25%)** | Tracks shear directly. |
| Endpoint mix index | 0.92 | 0.78 | **−0.14** | Below internal threshold of 0.85. |
| Ambient RH (%) | 18.3 | 24.2 | **+5.9 pp** | New HVAC schedule overlap with maintenance day. |
| Calender pressure (MPa) | 95.0 | 95.1 | ≈0 | Stable. |
| Line speed (m/min) | 12.0 | 12.0 | ≈0 | Stable. |

All deltas above are statistically meaningful (Welch \`|t|\` ≥ 3.5, n≥6 per side).

## Drift detection
\`detect_process_drift\` returns 6 runs with |z| ≥ 2 on cumulative shear; all 6 are post-maintenance.

## Recommended setpoint corrections
1. **Mixer RPM**: revert to **1,820 ± 30 RPM** (pre-maintenance setpoint).
2. **Mixing time**: revert endpoint trigger to **endpoint_mix_index ≥ 0.92** (or fixed 28 min minimum).
3. **HVAC**: target chamber RH ≤ **20%** during dry-electrode runs.
4. Add a **shear-energy floor alarm** at **8.0 kWh/kg-eq** to prevent silent drift.

## Risk
- Reverting RPM too aggressively risks active-material attrition; pair with adhesion + capacity verification on next 3 lots.
- HVAC change overlaps with calender, so changes should be staged.

> Confidence: **0.86**.`;
  return {
    finalText: 'Telemetry drift quantified. Recommend reverting RPM 1820 + mix time 28 min + RH ≤ 20%.',
    steps: [
      { kind: 'text', text: 'Aggregating telemetry across all Line 2 runs.' },
      { kind: 'tool', toolName: 'analyze_telemetry', arguments: { projectId, lineName: 'Line 2' } },
      { kind: 'text', text: 'Comparing each parameter pre/post mixer maintenance.' },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'parameters.mixerRpm', splitDate, lineName: 'Line 2' },
      },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'parameters.mixingTimeMin', splitDate, lineName: 'Line 2' },
      },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'parameters.humidityPctRH', splitDate, lineName: 'Line 2' },
      },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'telemetry.torqueAvgNm', splitDate, lineName: 'Line 2' },
      },
      { kind: 'text', text: 'Detecting drift on cumulative shear energy.' },
      {
        kind: 'tool',
        toolName: 'detect_process_drift',
        arguments: { projectId, variablePath: 'telemetry.cumulativeShearKwhPerKg', sigmaThreshold: 2, lineName: 'Line 2' },
      },
      { kind: 'text', text: 'Verifying with re-computed shear energy.' },
      { kind: 'tool', toolName: 'compute_cumulative_shear_energy', arguments: { projectId } },
      { kind: 'text', text: 'Drafting process telemetry report.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'process_telemetry_report',
          title: 'Line 2 telemetry drift — pre/post mixer maintenance',
          contentMarkdown: md,
          contentJson: {
            recommendedSetpoints: {
              mixerRpm: 1820,
              mixingTimeMin: 28,
              chamberRhPct: 20,
              shearFloorKwhPerKg: 8.0,
            },
            confidence: 0.86,
          },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
