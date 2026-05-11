import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { registerTool } from './registry';
import { ArtifactType, ArtifactStatus } from '@prisma/client';

const artifactTypes = [
  'root_cause_report',
  'experiment_plan',
  'process_window',
  'qualification_dossier',
  'defect_analysis',
  'supplier_batch_analysis',
  'degradation_forecast',
  'p_and_l_impact',
  'mes_change_request',
  'lab_work_instruction',
  'mission_synthesis',
  'process_telemetry_report',
] as const;

registerTool({
  name: 'create_artifact',
  description:
    'Create a new artifact (markdown + structured JSON) attached to the current mission and agent run.',
  category: 'artifact',
  permission: 'artifact:create',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: z.object({
    type: z.enum(artifactTypes),
    title: z.string(),
    contentMarkdown: z.string(),
    contentJson: z.record(z.any()).default({}),
    status: z.enum(['draft', 'ready_for_review']).default('ready_for_review'),
    metadata: z.record(z.any()).optional(),
  }),
  async handler(input, ctx) {
    if (!ctx.missionId) throw new Error('create_artifact requires missionId in context');
    const created = await prisma.artifact.create({
      data: {
        missionId: ctx.missionId,
        agentRunId: ctx.agentRunId,
        type: input.type as ArtifactType,
        title: input.title,
        contentMarkdown: input.contentMarkdown,
        contentJson: input.contentJson as any,
        status: input.status as ArtifactStatus,
        metadata: (input.metadata ?? {}) as any,
      },
    });
    return { artifactId: created.id, status: created.status };
  },
});

registerTool({
  name: 'update_artifact',
  description: 'Update an existing artifact (creates a new version).',
  category: 'artifact',
  permission: 'artifact:create',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: z.object({
    artifactId: z.string(),
    title: z.string().optional(),
    contentMarkdown: z.string().optional(),
    contentJson: z.record(z.any()).optional(),
    status: z.enum(['draft', 'ready_for_review', 'approved', 'rejected', 'archived']).optional(),
  }),
  async handler(input) {
    const existing = await prisma.artifact.findUnique({ where: { id: input.artifactId } });
    if (!existing) throw new Error('artifact not found');
    const updated = await prisma.artifact.update({
      where: { id: input.artifactId },
      data: {
        title: input.title ?? existing.title,
        contentMarkdown: input.contentMarkdown ?? existing.contentMarkdown,
        contentJson: (input.contentJson as any) ?? existing.contentJson,
        status: (input.status as ArtifactStatus) ?? existing.status,
        version: existing.version + 1,
      },
    });
    return { artifactId: updated.id, version: updated.version };
  },
});

registerTool({
  name: 'request_approval',
  description:
    'Request human approval for a previously-created artifact. Pauses agent until reviewer responds.',
  category: 'artifact',
  permission: 'artifact:create',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: z.object({
    artifactId: z.string(),
    note: z.string().optional(),
  }),
  async handler(input, ctx) {
    const artifact = await prisma.artifact.findUnique({ where: { id: input.artifactId } });
    if (!artifact) throw new Error('artifact not found');
    const approval = await prisma.approval.create({
      data: {
        artifactId: artifact.id,
        requestedByAgentRunId: ctx.agentRunId,
        decisionNote: input.note,
      },
    });
    return { approvalId: approval.id, status: approval.status };
  },
});

registerTool({
  name: 'build_qualification_dossier',
  description:
    'Aggregate the latest mission artifacts into a qualification dossier artifact (Markdown + structured sections).',
  category: 'artifact',
  permission: 'artifact:create',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: z.object({
    customerFacingSummary: z.string().optional(),
    openItems: z.array(z.string()).default([]),
  }),
  async handler(input, ctx) {
    if (!ctx.missionId) throw new Error('requires missionId');
    const mission = await prisma.mission.findUnique({
      where: { id: ctx.missionId },
      include: { artifacts: { orderBy: { createdAt: 'asc' } }, project: true },
    });
    if (!mission) throw new Error('mission not found');
    const sections = mission.artifacts
      .filter((a) => a.type !== 'qualification_dossier')
      .map((a) => `### ${a.title}\n\n${a.contentMarkdown}`)
      .join('\n\n---\n\n');
    const md = `# Qualification Dossier — ${mission.title}\n\n_Mission_: ${mission.objective}\n\n## Customer-facing summary\n\n${input.customerFacingSummary ?? 'TBD'}\n\n## Open items\n\n${input.openItems.length ? input.openItems.map((o) => `- ${o}`).join('\n') : '_None_'}\n\n---\n\n${sections}`;
    const created = await prisma.artifact.create({
      data: {
        missionId: ctx.missionId,
        agentRunId: ctx.agentRunId,
        type: 'qualification_dossier',
        title: `Qualification Dossier — ${mission.project.name}`,
        contentMarkdown: md,
        contentJson: {
          customerFacingSummary: input.customerFacingSummary ?? null,
          openItems: input.openItems,
          sourceArtifactIds: mission.artifacts.map((a) => a.id),
        } as any,
        status: 'ready_for_review',
      },
    });
    return { artifactId: created.id };
  },
});

registerTool({
  name: 'create_lab_work_instruction',
  description:
    'Create a lab work-instruction artifact (Markdown procedure + structured fields).',
  category: 'artifact',
  permission: 'artifact:create',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: z.object({
    title: z.string(),
    objective: z.string(),
    procedure: z.array(z.string()),
    measurements: z.array(z.string()),
    safetyNotes: z.array(z.string()).default([]),
    estimatedHours: z.number().positive().default(8),
  }),
  async handler(input, ctx) {
    if (!ctx.missionId) throw new Error('requires missionId');
    const md = `# ${input.title}\n\n## Objective\n${input.objective}\n\n## Procedure\n${input.procedure
      .map((s, i) => `${i + 1}. ${s}`)
      .join('\n')}\n\n## Measurements\n${input.measurements.map((s) => `- ${s}`).join('\n')}\n\n## Safety\n${
      input.safetyNotes.length ? input.safetyNotes.map((s) => `- ${s}`).join('\n') : '_Standard PPE._'
    }\n\n_Estimated time: ${input.estimatedHours} h_`;
    const created = await prisma.artifact.create({
      data: {
        missionId: ctx.missionId,
        agentRunId: ctx.agentRunId,
        type: 'lab_work_instruction',
        title: input.title,
        contentMarkdown: md,
        contentJson: input as any,
        status: 'ready_for_review',
      },
    });
    return { artifactId: created.id };
  },
});

registerTool({
  name: 'create_mes_change_request',
  description:
    'Create a Manufacturing Execution System (MES) change request artifact (HIGH-RISK, requires approval).',
  category: 'artifact',
  permission: 'tool:run:dangerous',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: z.object({
    title: z.string(),
    parameter: z.string(),
    currentValue: z.union([z.string(), z.number()]),
    proposedValue: z.union([z.string(), z.number()]),
    rationale: z.string(),
    rollbackPlan: z.string(),
  }),
  async handler(input, ctx) {
    if (!ctx.missionId) throw new Error('requires missionId');
    const md = `# MES Change Request — ${input.title}\n\n| Field | Value |\n| --- | --- |\n| Parameter | \`${input.parameter}\` |\n| Current | \`${input.currentValue}\` |\n| Proposed | \`${input.proposedValue}\` |\n\n## Rationale\n${input.rationale}\n\n## Rollback\n${input.rollbackPlan}\n\n> ⚠ This change requires reviewer approval before deployment.`;
    const created = await prisma.artifact.create({
      data: {
        missionId: ctx.missionId,
        agentRunId: ctx.agentRunId,
        type: 'mes_change_request',
        title: input.title,
        contentMarkdown: md,
        contentJson: input as any,
        status: 'ready_for_review',
        metadata: { highRisk: true } as any,
      },
    });
    await prisma.approval.create({
      data: {
        artifactId: created.id,
        requestedByAgentRunId: ctx.agentRunId,
      },
    });
    return { artifactId: created.id, requiresApproval: true };
  },
});
