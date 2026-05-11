import { prisma } from '@/lib/db/prisma';
import { publishMissionEvent } from './sse';
import { enqueueAgentRun, enqueueMissionOrchestration } from './queue';

export interface OrchestrateOptions {
  missionId: string;
  phase?: 'launch' | 'synthesize' | 'monitor';
}

const PRIMARY_AGENTS = [
  'root_cause',
  'supplier_batch',
  'process_telemetry',
  'vision',
  'degradation',
  'next_best_experiment',
  'process_window',
] as const;

export async function orchestrateMission({ missionId, phase = 'launch' }: OrchestrateOptions) {
  const mission = await prisma.mission.findUnique({
    where: { id: missionId },
    include: { agents: true, artifacts: true },
  });
  if (!mission) throw new Error('mission not found');

  if (phase === 'launch') {
    // Make sure status is running
    if (mission.status === 'draft' || mission.status === 'cancelled') {
      await prisma.mission.update({ where: { id: missionId }, data: { status: 'running' } });
      await publishMissionEvent(missionId, {
        type: 'mission_status',
        status: 'running',
        title: mission.title,
      });
    }

    const queued = mission.agents.filter((a) => a.status === 'queued');
    for (const a of queued) {
      await enqueueAgentRun(a.id);
    }
    return;
  }

  if (phase === 'monitor') {
    // If all primary agents are done and synthesizer not yet spawned, spawn it.
    const primary = mission.agents.filter((a) =>
      PRIMARY_AGENTS.includes(a.agentType as (typeof PRIMARY_AGENTS)[number]),
    );
    const synth = mission.agents.find((a) => a.agentType === 'mission_synthesizer');
    const allPrimaryDone =
      primary.length > 0 &&
      primary.every((a) =>
        ['completed', 'failed', 'cancelled', 'waiting_approval'].includes(a.status),
      );

    const allDone = mission.agents.every((a) =>
      ['completed', 'failed', 'cancelled'].includes(a.status),
    );

    if (allPrimaryDone && !synth) {
      // spawn qualification (after primaries) and then synthesizer (after qualification)
      const qual = mission.agents.find((a) => a.agentType === 'qualification');
      if (!qual) {
        const newQual = await prisma.agentRun.create({
          data: {
            missionId,
            agentType: 'qualification',
            title: 'Qualification Agent',
            objective:
              'Aggregate root-cause, experiment, process-window, and risk evidence into a qualification dossier.',
            modelProvider: 'local-mock',
            modelName: 'mock-materials-1',
          },
        });
        await enqueueAgentRun(newQual.id);
        return;
      }
      if (qual.status === 'completed') {
        const newSynth = await prisma.agentRun.create({
          data: {
            missionId,
            agentType: 'mission_synthesizer',
            title: 'Mission Synthesizer',
            objective:
              'Synthesize all agent artifacts into a single mission summary with consensus, recommended actions, and P&L impact.',
            modelProvider: 'local-mock',
            modelName: 'mock-materials-1',
          },
        });
        await enqueueAgentRun(newSynth.id);
        return;
      }
      await enqueueMissionOrchestration(missionId, 'monitor', { delayMs: 1500 });
      return;
    }

    if (synth && synth.status === 'completed' && allDone) {
      await prisma.mission.update({
        where: { id: missionId },
        data: {
          status: 'waiting_review',
          finalSummary: synth.resultSummary ?? null,
        },
      });
      await publishMissionEvent(missionId, {
        type: 'mission_status',
        status: 'waiting_review',
        title: mission.title,
        finalArtifactId: mission.artifacts.find((a) => a.type === 'mission_synthesis')?.id ?? null,
      });
      return;
    }
  }
}
