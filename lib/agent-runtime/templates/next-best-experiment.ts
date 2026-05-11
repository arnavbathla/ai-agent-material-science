import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Next-Best-Experiment Agent.

Design the smallest, most informative experiment to disambiguate the leading hypotheses. Use rank_uncertainties + design_experiment_matrix + estimate_experiment_cost + create_lab_work_instruction. Then call request_approval. Wait for human sign-off before any further action.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'next_best_experiment',
    displayName: 'Next-Best-Experiment Agent',
    shortDescription: 'Designs the minimum experiment that maximizes information gain.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nDesign the smallest experiment that disambiguates: (i) reduced cumulative shear energy and (ii) CB-17 D90 tail shift, as drivers of the recent scrap spike. Produce an experiment_plan artifact and a lab_work_instruction. Then request_approval.`,
    allowedTools: [
      'rank_uncertainties',
      'design_experiment_matrix',
      'estimate_experiment_cost',
      'create_artifact',
      'create_lab_work_instruction',
      'request_approval',
    ],
    artifactTypes: ['experiment_plan', 'lab_work_instruction'],
    requiresApproval: true,
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.8,
    maxToolCalls: 12,
  }),
);

registerMockScript('next_best_experiment', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const md = `# Experiment Plan — Disambiguate shear vs. CB-17

## Objective
Independently quantify how much of the post-maintenance scrap spike is driven by **reduced cumulative shear energy** vs. **CB-17 D90 tail shift**.

## Hypothesis
H1: Restoring shear (RPM 1820, time 28 min) recovers ≥ 4 pp of yield, even with CB-17.
H2: Substituting prior CB lot at restored shear recovers ≥ 5 pp of yield.

## Design (2 × 2 factorial, 3 cells per cell)
| | Restored shear (RPM 1820, t 28 min) | New shear (RPM 1700, t 22 min) |
| --- | --- | --- |
| **Prior CB lot** | A1 (control) | A2 |
| **CB-17** | B1 | B2 (current state) |

3 cells per cell × 2 × 2 = **12 cells**. Calender pressure held at 95 MPa. Humidity ≤ 20% chamber RH.

## Measurements
- Loading, thickness, porosity (in-line).
- Adhesion 5 strips per roll.
- Formation EIS + first-cycle capacity.
- 100-cycle screen at C/3.
- SEM cross-section on 1 cell per cell.

## Pass/fail thresholds
- Adhesion ≥ 220 N/m.
- Defect rate ≤ 3.0%.
- Formation EIS ≤ 16.5 mΩ.
- 100-cycle retention ≥ 92%.

## Cost / timeline
- Total cells: **12**
- Estimated total cost: **≈ $3,360**
- Duration: **8 days** (build + formation + 100-cycle screen).

## Risk
- Restoring RPM may accelerate active-material attrition; SEM cross-section + capacity check captures this.

## Approval requested
This plan requires reviewer approval before lab execution.`;
  return {
    finalText: 'Experiment plan drafted; approval requested.',
    steps: [
      { kind: 'text', text: 'Ranking the largest open uncertainties.' },
      { kind: 'tool', toolName: 'rank_uncertainties', arguments: { projectId } },
      { kind: 'text', text: 'Designing a 2x2 factorial: shear × CB lot.' },
      {
        kind: 'tool',
        toolName: 'design_experiment_matrix',
        arguments: {
          projectId,
          hypothesis: 'restoring shear and/or substituting CB lot recovers yield',
          factors: [
            { name: 'shear_profile', levels: ['restored', 'current'] },
            { name: 'cb_lot', levels: ['prior', 'CB-17'] },
          ],
          samplesPerCell: 3,
        },
      },
      { kind: 'text', text: 'Estimating experiment cost and duration.' },
      {
        kind: 'tool',
        toolName: 'estimate_experiment_cost',
        arguments: { projectId, samples: 12, cellsPerSample: 1 },
      },
      { kind: 'text', text: 'Drafting the experiment plan artifact.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'experiment_plan',
          title: '2×2 DOE: shear profile × CB lot (Line 2)',
          contentMarkdown: md,
          contentJson: {
            factors: ['shear_profile', 'cb_lot'],
            cells: 12,
            durationDays: 8,
            costUsd: 3360,
            confidence: 0.8,
          },
          status: 'ready_for_review',
        },
      },
      { kind: 'text', text: 'Generating the matching lab work instruction.' },
      {
        kind: 'tool',
        toolName: 'create_lab_work_instruction',
        arguments: {
          title: 'LWI: Shear × CB DOE (Line 2)',
          objective: 'Build 12 cells across the shear×CB factorial and run formation + 100-cycle screen.',
          procedure: [
            'Receive blended slurry per setpoint matrix; record materialBatchId, mixerRpm, mixingTimeMin, RH.',
            'Coat at 12 m/min; record thickness mean/std.',
            'Calender at 95 MPa; record porosity, adhesion (5 strips per roll).',
            'Build 12 cells (3 per matrix cell).',
            'Run formation: 0.05C CCCV to 4.2V × 3 cycles.',
            'Run 100-cycle C/3 screen at 25°C.',
            'Pull 4 cells (1 per matrix cell) for SEM cross-section.',
          ],
          measurements: ['loading', 'thickness', 'porosity', 'adhesion', 'formation EIS', 'capacity', '100-cycle retention'],
          safetyNotes: ['Standard PPE for dry-electrode lab.', 'Treat CB-17 batch as dust-hazard per SDS.'],
          estimatedHours: 24,
        },
      },
      { kind: 'text', text: 'Requesting reviewer approval before lab execution.' },
      {
        kind: 'tool',
        toolName: 'request_approval',
        arguments: {
          artifactId: '__last_experiment_plan__',
          note: 'Approval to execute 2×2 DOE on Line 2 cells (12 cells, ≈ $3,360, 8 days).',
        },
      },
    ],
  };
});
