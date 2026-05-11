import { prisma } from '@/lib/db/prisma';
import { enqueueMissionOrchestration } from './queue';

export interface LaunchDemoOptions {
  userId: string;
  organizationId: string;
}

/**
 * One-click demo launcher: creates the canonical "Investigate Line 2 scrap spike"
 * mission with all 7 primary agents queued and the mixer-maintenance split date
 * stamped on mission metadata.
 */
export async function launchLine2ScrapDemoMission({ userId, organizationId }: LaunchDemoOptions) {
  // Find the seeded project for this org.
  const project = await prisma.project.findFirst({
    where: { organizationId, name: 'Dry Electrode Scale-Up / Line 2' },
  });
  if (!project) {
    throw new Error('Seeded "Dry Electrode Scale-Up / Line 2" project not found. Run pnpm db:seed.');
  }

  const mission = await prisma.mission.create({
    data: {
      projectId: project.id,
      title: 'Investigate Line 2 scrap spike',
      objective:
        'Scrap on dry-electrode Line 2 increased from 6.2% to 14.1% after last week. Launch agents to identify root cause, recommend the next experiment, and prepare a qualification-ready action plan.',
      status: 'running',
      priority: 'high',
      createdById: userId,
      metadata: {
        splitDate: '2026-04-08T00:00:00.000Z',
        sourceLine: 'Line 2',
        baseline: { scrapPct: 6.2 },
        current: { scrapPct: 14.1 },
        seededDemo: true,
      } as any,
    },
  });

  const primaryAgents = [
    {
      agentType: 'root_cause' as const,
      title: 'Root Cause Agent',
      objective:
        'Investigate the cause of the post-maintenance scrap shift on Line 2. Produce a root_cause_report.',
    },
    {
      agentType: 'supplier_batch' as const,
      title: 'Supplier Batch Agent',
      objective: 'Identify any out-of-family material lots and correlate them to downstream cell yield.',
    },
    {
      agentType: 'process_telemetry' as const,
      title: 'Process Telemetry Agent',
      objective: 'Quantify the pre/post mixer-maintenance shift across mixer RPM, mixing time, humidity, and shear energy.',
    },
    {
      agentType: 'vision' as const,
      title: 'Vision / Defect Agent',
      objective: 'Cluster defect images and quantify defect-mix shift over the past two weeks.',
    },
    {
      agentType: 'degradation' as const,
      title: 'Degradation Agent',
      objective: 'Forecast cycle-life and impedance risk for the proposed fix.',
    },
    {
      agentType: 'next_best_experiment' as const,
      title: 'Next-Best-Experiment Agent',
      objective: 'Design the smallest experiment to disambiguate shear vs. CB-17 effects. Request approval.',
    },
    {
      agentType: 'process_window' as const,
      title: 'Process Window Agent',
      objective: 'Fit and simulate the safe operating envelope; produce a process_window artifact.',
    },
  ];

  const created = [];
  for (const a of primaryAgents) {
    const row = await prisma.agentRun.create({
      data: {
        missionId: mission.id,
        agentType: a.agentType,
        title: a.title,
        objective: a.objective,
        modelProvider: process.env.DEFAULT_MODEL_PROVIDER ?? 'local-mock',
        modelName: process.env.DEFAULT_MODEL_NAME ?? 'mock-materials-1',
        maxBudgetUsd: Number(process.env.AGENT_RUNTIME_DEFAULT_BUDGET_USD ?? 2.5),
        maxToolCalls: Number(process.env.AGENT_RUNTIME_DEFAULT_MAX_TOOL_CALLS ?? 24),
        maxRuntimeMs: Number(process.env.AGENT_RUNTIME_DEFAULT_MAX_RUNTIME_MS ?? 300_000),
      },
    });
    created.push(row);
  }

  await enqueueMissionOrchestration(mission.id, 'launch');

  return { mission, agents: created };
}
