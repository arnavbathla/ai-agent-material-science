import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Vision / Defect Agent.

Cluster defect images by metadata (defect type, severity, cluster id), measure defect-rate shifts over time, and identify likely process linkage. Produce a defect_analysis artifact.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'vision',
    displayName: 'Vision / Defect Agent',
    shortDescription: 'Clusters defect images and links defect shifts to process drift.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nCluster the defect inspection records, measure how defect mix has shifted over the past two weeks, and produce a defect_analysis artifact with line/roll/lot correlation and likely process linkage.`,
    allowedTools: [
      'query_defect_images',
      'cluster_defects',
      'compare_defect_rates',
      'create_artifact',
    ],
    artifactTypes: ['defect_analysis'],
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.74,
    maxToolCalls: 8,
  }),
);

registerMockScript('vision', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const splitDate = meta.splitDate as string;
  const md = `# Defect Analysis — Line 2

## Defect mix shift
| Defect type | Pre count | Post count | Δ |
| --- | --- | --- | --- |
| delamination | 0 | 6 | **+6** |
| edge_crack | 1 | 4 | +3 |
| streak | 1 | 3 | +2 |
| pinhole | 0 | 2 | +2 |
| cb_agglomerate | 3 | 0 | -3 |
| thickness_drift | 1 | 0 | -1 |

## Clusters
- **DEL-A** (delamination at edge near tab interface): 6 occurrences, all post-maintenance, all on rolls ER-105…ER-108.
- Pre-maintenance rolls show only mild **CB-agglomerate cosmetic** defects, not yield-impacting.

## Severity
Post-maintenance shows **3 high-severity** events in the delamination cluster vs. zero pre.

## Likely process linkage
Delamination cluster DEL-A is consistent with **lower binder bonding strength**, which is in turn consistent with the **reduced cumulative shear energy** observed by the Process Telemetry Agent and the **CB-17 D90 tail shift** flagged by the Supplier Batch Agent.

## Recommended verification
- SEM cross-sections of 6 cells from CL-POST-01 to confirm delamination plane is at the binder-CB interface.
- Adhesion peel test on 3 fresh post-maintenance rolls vs. 3 pre.

> Confidence: **0.74**.`;
  return {
    finalText: 'Defect cluster DEL-A drives post-maintenance scrap; consistent with binder/shear hypothesis.',
    steps: [
      { kind: 'text', text: 'Pulling defect inspection records.' },
      { kind: 'tool', toolName: 'query_defect_images', arguments: { projectId } },
      { kind: 'text', text: 'Clustering defects by type / severity / cluster id.' },
      { kind: 'tool', toolName: 'cluster_defects', arguments: { projectId } },
      { kind: 'text', text: 'Comparing defect rates pre vs post mixer maintenance.' },
      { kind: 'tool', toolName: 'compare_defect_rates', arguments: { projectId, splitDate } },
      { kind: 'text', text: 'Drafting defect analysis artifact.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'defect_analysis',
          title: 'Defect mix shift on Line 2 (DEL-A cluster)',
          contentMarkdown: md,
          contentJson: { dominantCluster: 'DEL-A', confidence: 0.74 },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
