import { getPub, channels } from '@/lib/db/redis';

export interface BaseEvent {
  at: string;
  type: string;
  [key: string]: unknown;
}

export async function publishMissionEvent(missionId: string, event: Omit<BaseEvent, 'at'>) {
  const pub = getPub();
  await pub.publish(channels.mission(missionId), JSON.stringify({ at: new Date().toISOString(), ...event }));
}

export async function publishAgentEvent(agentRunId: string, event: Omit<BaseEvent, 'at'>) {
  const pub = getPub();
  const payload = JSON.stringify({ at: new Date().toISOString(), ...event });
  await pub.publish(channels.agent(agentRunId), payload);
}
