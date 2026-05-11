import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Supplier Batch Agent.

Investigate whether supplier or raw-material variation explains downstream performance drift. Compare CoAs, identify out-of-family batches, and correlate batches to downstream yield. Produce a supplier_batch_analysis artifact with a clear hold/blend/retest/reject recommendation per suspect batch.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'supplier_batch',
    displayName: 'Supplier Batch Agent',
    shortDescription: 'Identifies out-of-family supplier lots and correlates them to yield.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nIdentify any incoming material batches that are out-of-family and correlate each suspect batch to downstream cell-lot yield. Produce a supplier_batch_analysis artifact.`,
    allowedTools: [
      'query_material_batches',
      'compare_coa_values',
      'correlate_batch_to_yield',
      'identify_out_of_family_batches',
      'create_artifact',
    ],
    artifactTypes: ['supplier_batch_analysis'],
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.79,
    maxToolCalls: 10,
  }),
);

registerMockScript('supplier_batch', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const md = `# Supplier Batch Analysis — Line 2

## Suspect batches

| Batch | Material | Finding | Recommendation |
| --- | --- | --- | --- |
| **CB-17** | Carbon black | D90 = 138 µm vs historical 95–105 µm; SEM agglomerates at ~0.6% area | **Hold remaining inventory; blend ≤ 30% with prior CB lot until D90 returns to spec** |
| PTFE-204 | Binder | Within ±1σ of historical CoA | Accept |
| GR-882 | Graphite | Within historical envelope | Accept |
| SI-042 | Si nano-blend | Within historical envelope | Accept |
| NMC-811-59 | Cathode powder | Within historical envelope | Accept |

## Out-of-family signals
- CB-17 D90 z-score vs prior 8 CB lots: **+2.7σ**
- Moisture: 410 ppm (CB-17) vs historical CB ~150–250 ppm: **+1.9σ**

## Downstream correlation
- Cell lots that consumed CB-17 (CL-POST-01/02/03): mean scrap **13.1%** vs lots that did not (CL-PRE-01/02/03): mean scrap **6.2%**.
- Difference is **+6.9 pp**, consistent with the wider Mission Control's root-cause hypothesis #2.

## Recommendation
- **Hold** remaining CB-17 inventory pending an incoming SEM + PSD re-test.
- **Blend** any continued use to ≤ 30% CB-17 with the prior CB lot.
- **Open supplier corrective action** to investigate the agglomeration step at the supplier's micronizer.

> Confidence: **0.79**.`;
  return {
    finalText: 'CB-17 flagged out-of-family; recommend hold + blend ≤ 30%.',
    steps: [
      { kind: 'text', text: 'Querying material batches for the project.' },
      { kind: 'tool', toolName: 'query_material_batches', arguments: { projectId } },
      { kind: 'text', text: 'Identifying out-of-family batches (PSD/moisture > 2σ).' },
      { kind: 'tool', toolName: 'identify_out_of_family_batches', arguments: { projectId } },
      { kind: 'text', text: 'Correlating each batch to downstream cell-lot yield.' },
      { kind: 'tool', toolName: 'correlate_batch_to_yield', arguments: { projectId, materialType: 'carbon_black' } },
      { kind: 'text', text: 'Comparing CB-17 CoA to a known-good prior lot.' },
      {
        kind: 'tool',
        toolName: 'compare_coa_values',
        arguments: { projectId, batchCodeA: 'PTFE-204', batchCodeB: 'CB-17' },
      },
      { kind: 'text', text: 'Drafting supplier batch analysis artifact.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'supplier_batch_analysis',
          title: 'CB-17 supplier batch analysis (Line 2)',
          contentMarkdown: md,
          contentJson: {
            suspectBatches: ['CB-17'],
            recommendation: { 'CB-17': 'hold_and_blend_le_30pct' },
            confidence: 0.79,
          },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
