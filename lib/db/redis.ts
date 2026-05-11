import IORedis, { Redis } from 'ioredis';

declare global {
  // eslint-disable-next-line no-var
  var __redis__: Redis | undefined;
  // eslint-disable-next-line no-var
  var __redisSub__: Redis | undefined;
  // eslint-disable-next-line no-var
  var __redisPub__: Redis | undefined;
}

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

function makeRedis(label: string) {
  const client = new IORedis(REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectionName: `mmc:${label}`,
    lazyConnect: false,
  });
  client.on('error', (err) => {
    if ((err as { code?: string }).code !== 'ECONNREFUSED') {
      // eslint-disable-next-line no-console
      console.error(`[redis:${label}]`, err.message);
    }
  });
  return client;
}

export function getRedis(): Redis {
  if (!global.__redis__) global.__redis__ = makeRedis('default');
  return global.__redis__;
}

export function getPub(): Redis {
  if (!global.__redisPub__) global.__redisPub__ = makeRedis('pub');
  return global.__redisPub__;
}

export function getSub(): Redis {
  if (!global.__redisSub__) global.__redisSub__ = makeRedis('sub');
  return global.__redisSub__;
}

// Channel naming
export const channels = {
  mission: (id: string) => `mmc:mission:${id}`,
  agent: (id: string) => `mmc:agent:${id}`,
};
