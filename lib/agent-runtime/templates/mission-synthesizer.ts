import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Mission Synthesizer.

Read the outputs from all specialist agents on this mission and produce a single mission_synthesis artifact: consensus root cause, agreement/disagreement across agents, recommended actions, expected P&L impact, approval gates, and next-mission suggestions.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'mission_synthesizer',
    displayName: 'Mission Synthesizer',
    shortDescription: 'Synthesizes all agent artifacts into the final mission summary.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nProduce a single mission_synthesis artifact summarizing the conclusions from all sibling agents on this mission.`,
    allowedTools: ['estimate_p_and_l_impact', 'create_artifact', 'add_mission_note'],
    artifactTypes: ['mission_synthesis'],
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.85,
    maxToolCalls: 6,
  }),
);

registerMockScript('mission_synthesizer', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const md = `# Mission Synthesis — ${meta.missionTitle}

## Consensus
The most likely driver of the post-maintenance scrap spike on Line 2 is **reduced cumulative shear energy** after mixer recommissioning, **compounded by carbon-black batch CB-17's shifted D90 tail**.

Evidence chain (all confirmed independently by ≥ 2 agents):
- Cumulative shear energy fell from 8.6 → 6.4 kWh/kg-eq (Process Telemetry Agent, Root Cause Agent).
- Adhesion fell from ~245 → ~165 N/m (Root Cause Agent, Process Window Agent).
- Defect cluster DEL-A (delamination) appeared exclusively on post-maintenance rolls (Vision Agent).
- Formation EIS rose from ~14.6 → ~19.5 mΩ (Degradation Agent).
- CB-17 is +2.7σ on D90 vs. historical CB lots (Supplier Batch Agent).

## Disagreements
None material. The Vision Agent could not independently rule out humidity contribution; the Process Telemetry Agent assesses humidity contribution as small relative to shear.

## Recommended action package
1. **Revert mixer setpoints** to RPM 1820, mixing time 28 min, target endpoint mix index ≥ 0.92.
2. **Hold remaining CB-17 inventory**; allow blending ≤ 30% with prior CB lot.
3. **Add MES alarm** at cumulative shear floor 8.0 kWh/kg-eq.
4. **Execute the 2×2 DOE** (shear × CB lot, 12 cells).
5. **Open supplier corrective action** with CB vendor on D90 tail.
6. **Re-baseline yield** after one full lot at restored setpoints meets pass thresholds.

## Expected yield recovery
**4.5 – 6.2 percentage points** (Root Cause Agent estimate, Supplier Batch Agent corroboration).

## Expected P&L impact
At the 2.4M cells/yr × $110 ASP run rate, recovering 5 pp ≈ **$8.5M / yr** revenue, ≈ **$3.3M / yr** gross profit.

## Risk to cycle life
**Low-to-medium**. Higher shear may accelerate active-material attrition. Validate with EIS + 100-cycle screen on first post-fix lot.

## Approval decisions needed
- Approve **experiment plan** (Next-Best-Experiment Agent).
- Approve **MES change request** for shear floor alarm + setpoint reversion.
- Approve **qualification dossier** for pilot-line resumption.

## Next mission suggestions
- "Continuous shear-energy SPC for Line 2": deploy real-time SPC chart and feedback loop.
- "Supplier CB qualification refresh": tighten incoming PSD spec on D90 to ≤ 110 µm.

> Confidence: **0.85**.`;
  return {
    finalText:
      'Consensus: most likely driver is reduced cumulative shear energy after mixer maintenance, compounded by carbon black batch CB-17\'s shifted D90 tail. Recommended next experiment: 3-run DOE restoring prior shear profile while holding calender pressure constant and comparing CB-17 vs prior carbon batch. Expected yield recovery: 4.5–6.2 points. Risk to cycle life: low-to-medium; validate with EIS and 100-cycle screen.',
    steps: [
      { kind: 'text', text: 'Estimating P&L impact of recovering 5 pp of yield.' },
      {
        kind: 'tool',
        toolName: 'estimate_p_and_l_impact',
        arguments: { projectId, yieldDeltaPp: 5 },
      },
      {
        kind: 'tool',
        toolName: 'add_mission_note',
        arguments: { note: 'Mission synthesis complete; awaiting reviewer approvals on experiment plan + dossier.' },
      },
      { kind: 'text', text: 'Drafting the final mission synthesis artifact.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'mission_synthesis',
          title: 'Mission synthesis — Line 2 scrap (CB-17 + reduced shear)',
          contentMarkdown: md,
          contentJson: {
            consensus: 'reduced_shear + cb17_d90_tail',
            expectedYieldRecoveryPp: { low: 4.5, high: 6.2 },
            expectedRevenueUsd: 8_500_000,
            expectedGrossProfitUsd: 3_300_000,
            cycleLifeRisk: 'low_to_medium',
            confidence: 0.85,
          },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
