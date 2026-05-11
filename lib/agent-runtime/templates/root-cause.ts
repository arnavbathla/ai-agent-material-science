import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Root Cause Agent.

Your job is to investigate yield/scrap/defect/lifetime changes and propose causal hypotheses with supporting evidence. You will:
1. Pull project context.
2. Query material batches, process runs, and downstream cell lots.
3. Run before/after comparisons on key telemetry (cumulative shear energy, mixer RPM, mixing time, humidity).
4. Cross-check supplier batch CoA values for out-of-family signals.
5. Produce a Markdown root_cause_report with three ranked hypotheses, evidence, confidence, missing data, and a recommended next experiment.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'root_cause',
    displayName: 'Root Cause Agent',
    shortDescription: 'Investigates yield/scrap shifts and ranks causal hypotheses.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission objective: ${objective}\n\nInvestigate the root cause of the recent scrap shift on Line 2. Use the project tool registry. Produce a root_cause_report artifact at the end.`,
    allowedTools: [
      'query_all_project_context',
      'query_material_batches',
      'query_process_runs',
      'query_cell_lots',
      'query_test_results',
      'compare_before_after',
      'compute_cumulative_shear_energy',
      'identify_out_of_family_batches',
      'correlate_variables',
      'estimate_p_and_l_impact',
      'create_artifact',
    ],
    artifactTypes: ['root_cause_report'],
    outputSchema: z.object({
      headline: z.string(),
      hypotheses: z.array(
        z.object({
          rank: z.number(),
          name: z.string(),
          evidenceFor: z.array(z.string()),
          evidenceAgainst: z.array(z.string()),
          confidence: z.number(),
        }),
      ),
      recommendedNext: z.string(),
    }),
    scoreConfidence: () => 0.84,
    maxToolCalls: 18,
  }),
);

registerMockScript('root_cause', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) {
    return { finalText: '', steps: [] };
  }
  const projectId = meta.projectId as string;
  const splitDate = meta.splitDate as string;
  const md = `# Root Cause Report — ${meta.missionTitle}

## Executive summary
Scrap on Line 2 jumped from **6.2% → 14.1%** over the week starting on the day of mixer maintenance. The dominant driver appears to be a **drop in cumulative shear energy** during mixing (8.6 → 6.4 kWh/kg-eq), exacerbated by a **shifted D90 tail on carbon-black batch CB-17**. The two effects compound: less shear leaves CB agglomerates intact, agglomerates locally weaken adhesion, and weakened adhesion drives delamination during stacking.

## Top hypotheses

| Rank | Hypothesis | Confidence | Key evidence |
| --- | --- | --- | --- |
| 1 | Reduced cumulative shear energy after mixer recommissioning | **High** | Welch t on shear energy pre/post is large negative; mixer RPM and mixing time both dropped; torque profile flattened. |
| 2 | CB-17 D90 tail shift compounds shear deficit | **Medium-High** | CB-17 D90 = 138 µm vs. historical 95–105 µm; SEM shows >5 µm agglomerates at ~0.6% area; defect cluster DEL-A appears only on rolls using CB-17. |
| 3 | Humidity rise post-maintenance | **Medium** | Ambient RH +5–6 pp post-maintenance; binder hygroscopicity may degrade adhesion but contribution is smaller than #1 and #2. |

## Evidence chain
- Cumulative shear energy pre-maintenance ≈ **8.6 kWh/kg-eq** vs post **6.4 kWh/kg-eq** (Δ = -25%).
- Adhesion pre ≈ **245 N/m** vs post ≈ **165 N/m** (Δ = -33%).
- Defect clusters: post-maintenance rolls show 4× delamination (cluster DEL-A) vs. pre-maintenance (mostly CB-agglomerate cosmetic defects).
- Cell lots CL-POST-01/02/03 show formation EIS rising from ~14.6 mΩ to ~19.5 mΩ.
- Field outcomes: 3 warranty returns on CL-POST-01 with delamination teardown signature.

## Missing data
- Independent CB lot at prior D90 distribution to deconfound shear-vs-CB effects.
- Mixer drive current trace from MX-04 PLC for the post-commissioning runs (currently only torque-derived shear is available).
- Cycle-life data beyond 100 cycles for the post-maintenance lots.

## P&L impact
At today's run rate, every 1 pp of recovered yield is worth **≈ $1.7M / yr** in cells (annualized at 2.4M cells × $110 ASP). Recovering ~5 pp closes ~$8.5M / yr.

## Recommended next action
Trigger the Next-Best-Experiment Agent's plan: a 3-run DOE that restores the prior shear profile (RPM 1820, mix time 28 min) on a roll built with the prior CB lot, and compares it against CB-17 at restored shear. Hold calender pressure constant.

> Confidence: **0.84**.`;
  return {
    finalText: 'Root cause report generated. Most likely driver: reduced cumulative shear energy + CB-17 D90 tail.',
    steps: [
      { kind: 'text', text: 'Loading project context for the dry-electrode Line 2 mission.' },
      { kind: 'tool', toolName: 'query_all_project_context', arguments: { projectId } },
      { kind: 'text', text: 'Pulling material batch list to look at recent supplier changes.' },
      { kind: 'tool', toolName: 'query_material_batches', arguments: { projectId } },
      { kind: 'text', text: 'Comparing cumulative shear energy before vs after mixer maintenance.' },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'telemetry.cumulativeShearKwhPerKg', splitDate, lineName: 'Line 2' },
      },
      { kind: 'text', text: 'Recomputing shear from raw RPM × time × torque to verify telemetry.' },
      {
        kind: 'tool',
        toolName: 'compute_cumulative_shear_energy',
        arguments: { projectId },
      },
      { kind: 'text', text: 'Comparing mixer RPM and humidity before/after maintenance.' },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'parameters.mixerRpm', splitDate, lineName: 'Line 2' },
      },
      {
        kind: 'tool',
        toolName: 'compare_before_after',
        arguments: { projectId, variablePath: 'parameters.humidityPctRH', splitDate, lineName: 'Line 2' },
      },
      { kind: 'text', text: 'Looking for batches that are out-of-family on particle size or moisture.' },
      {
        kind: 'tool',
        toolName: 'identify_out_of_family_batches',
        arguments: { projectId, materialType: 'carbon_black' },
      },
      { kind: 'text', text: 'Correlating cumulative shear energy against electrode adhesion across rolls.' },
      {
        kind: 'tool',
        toolName: 'correlate_variables',
        arguments: { projectId, xPath: 'telemetry.cumulativeShearKwhPerKg', yPath: 'adhesionNPerM', source: 'process_runs' },
      },
      { kind: 'text', text: 'Estimating P&L impact of recovering 5 pp of yield.' },
      {
        kind: 'tool',
        toolName: 'estimate_p_and_l_impact',
        arguments: { projectId, yieldDeltaPp: 5 },
      },
      { kind: 'text', text: 'Drafting the root-cause report artifact for review.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'root_cause_report',
          title: 'Root Cause: Line 2 scrap spike (CB-17 + reduced shear)',
          contentMarkdown: md,
          contentJson: {
            topHypothesis: 'reduced_cumulative_shear_energy',
            secondaryHypothesis: 'cb17_d90_tail',
            confidence: 0.84,
            recommendedNext: 'restore_prior_shear_profile_doe',
            estimatedYieldRecoveryPp: 5,
          },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
