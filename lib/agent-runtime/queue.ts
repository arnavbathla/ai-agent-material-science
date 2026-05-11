import { Queue, QueueEvents } from 'bullmq';
import { getRedis } from '@/lib/db/redis';

export const QUEUE_AGENT_RUNS = 'mmc-agent-runs';
export const QUEUE_MISSION_ORCHESTRATOR = 'mmc-mission-orchestrator';

let _agentQueue: Queue | null = null;
let _missionQueue: Queue | null = null;

export function getAgentQueue() {
  if (!_agentQueue) {
    _agentQueue = new Queue(QUEUE_AGENT_RUNS, { connection: getRedis() });
  }
  return _agentQueue;
}

export function getMissionQueue() {
  if (!_missionQueue) {
    _missionQueue = new Queue(QUEUE_MISSION_ORCHESTRATOR, { connection: getRedis() });
  }
  return _missionQueue;
}

export interface AgentRunJobData {
  agentRunId: string;
  resume?: boolean;
}

export interface MissionOrchestratorJobData {
  missionId: string;
  phase?: 'launch' | 'synthesize' | 'monitor';
}

export async function enqueueAgentRun(agentRunId: string, opts?: { delayMs?: number; resume?: boolean }) {
  const q = getAgentQueue();
  await q.add(
    'run',
    { agentRunId, resume: opts?.resume } satisfies AgentRunJobData,
    {
      jobId: `agent_${agentRunId}_${Date.now()}`,
      delay: opts?.delayMs ?? 0,
      removeOnComplete: 200,
      removeOnFail: 50,
      attempts: 1,
    },
  );
}

export async function enqueueMissionOrchestration(
  missionId: string,
  phase: 'launch' | 'synthesize' | 'monitor' = 'launch',
  opts?: { delayMs?: number },
) {
  const q = getMissionQueue();
  await q.add(
    phase,
    { missionId, phase } satisfies MissionOrchestratorJobData,
    {
      jobId: `mission_${missionId}_${phase}_${Date.now()}`,
      delay: opts?.delayMs ?? 0,
      removeOnComplete: 50,
      removeOnFail: 20,
      attempts: 1,
    },
  );
}
