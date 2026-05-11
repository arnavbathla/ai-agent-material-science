/**
 * Materials Mission Control — background worker.
 *
 * Long-running process that consumes the BullMQ queues:
 *   - mmc-agent-runs       (one job = one agent run iteration)
 *   - mmc-mission-orchestrator (spawns dependent agents and finalizes missions)
 *
 * Run with: pnpm worker
 */

import 'dotenv/config';
import { Worker, type Job } from 'bullmq';
import { getRedis } from '../lib/db/redis';
import {
  QUEUE_AGENT_RUNS,
  QUEUE_MISSION_ORCHESTRATOR,
  type AgentRunJobData,
  type MissionOrchestratorJobData,
} from '../lib/agent-runtime/queue';
import { runAgent } from '../lib/agent-runtime/runtime';
import { orchestrateMission } from '../lib/agent-runtime/orchestrator';
import { ensureToolsRegistered } from '../lib/tools';
import { ensureTemplatesRegistered } from '../lib/agent-runtime/templates/registry';
import '../lib/agent-runtime/templates';

const concurrency = Number(process.env.AGENT_RUNTIME_MAX_CONCURRENCY ?? 8);

ensureToolsRegistered();
ensureTemplatesRegistered();

const connection = getRedis();

// eslint-disable-next-line no-console
console.log(`[worker] starting (concurrency=${concurrency})`);

const agentWorker = new Worker<AgentRunJobData>(
  QUEUE_AGENT_RUNS,
  async (job: Job<AgentRunJobData>) => {
    const { agentRunId, resume } = job.data;
    // eslint-disable-next-line no-console
    console.log(`[worker:agent] run=${agentRunId} resume=${!!resume}`);
    try {
      await runAgent({ agentRunId, resume });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[worker:agent] run=${agentRunId} failed`, err);
      throw err;
    }
  },
  { connection, concurrency },
);

const missionWorker = new Worker<MissionOrchestratorJobData>(
  QUEUE_MISSION_ORCHESTRATOR,
  async (job: Job<MissionOrchestratorJobData>) => {
    const { missionId, phase } = job.data;
    // eslint-disable-next-line no-console
    console.log(`[worker:mission] mission=${missionId} phase=${phase}`);
    try {
      await orchestrateMission({ missionId, phase });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[worker:mission] mission=${missionId} failed`, err);
      throw err;
    }
  },
  { connection, concurrency: 4 },
);

agentWorker.on('failed', (job, err) => {
  // eslint-disable-next-line no-console
  console.error(`[worker:agent] job ${job?.id} failed:`, err.message);
});
missionWorker.on('failed', (job, err) => {
  // eslint-disable-next-line no-console
  console.error(`[worker:mission] job ${job?.id} failed:`, err.message);
});

async function shutdown() {
  // eslint-disable-next-line no-console
  console.log('[worker] shutting down');
  await Promise.all([agentWorker.close(), missionWorker.close()]);
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
