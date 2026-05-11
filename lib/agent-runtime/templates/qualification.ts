import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Qualification Agent.

Aggregate root-cause, supplier batch, telemetry, defect, degradation, experiment, and process-window artifacts into a single qualification dossier suitable for pilot-line or production approval. Use build_qualification_dossier and request_approval.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'qualification',
    displayName: 'Qualification Agent',
    shortDescription: 'Builds the qualification evidence packet.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nBuild a qualification dossier that aggregates all current mission artifacts, with a customer-facing summary and explicit open items. Then request_approval.`,
    allowedTools: ['build_qualification_dossier', 'request_approval'],
    artifactTypes: ['qualification_dossier'],
    requiresApproval: true,
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.82,
    maxToolCalls: 4,
  }),
);

registerMockScript('qualification', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const customerFacingSummary = `Pilot-line scrap on Line 2 increased from 6.2% to 14.1% following mixer maintenance and the introduction of carbon-black batch CB-17. Investigation across 7 specialist agents converged on two compounding causes: a 25% drop in cumulative shear energy after mixer recommissioning, and a +30% D90 tail shift on CB-17. Recommended action package: revert mixing setpoints, hold/blend CB-17, and validate via a 12-cell DOE before re-baselining yield. Expected yield recovery: 4–6 percentage points. Cycle-life risk: low-to-medium pending validation tests.`;
  const openItems = [
    'Approve experiment plan and schedule lab DOE.',
    'Open supplier corrective action with CB-17 vendor.',
    'Validate cycle-life retention beyond 100 cycles for next post-fix lot.',
    'Add cumulative shear floor alarm at 8.0 kWh/kg-eq to MES.',
  ];
  return {
    finalText: 'Qualification dossier produced; approval requested.',
    steps: [
      { kind: 'text', text: 'Aggregating all upstream artifacts into a qualification dossier.' },
      {
        kind: 'tool',
        toolName: 'build_qualification_dossier',
        arguments: {
          customerFacingSummary,
          openItems,
        },
      },
      { kind: 'text', text: 'Requesting reviewer approval on the dossier.' },
      {
        kind: 'tool',
        toolName: 'request_approval',
        arguments: { artifactId: '__last_artifact__', note: 'Qualification dossier ready for review.' },
      },
    ],
  };
});
