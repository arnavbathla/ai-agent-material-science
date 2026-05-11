import { getSub, channels } from '@/lib/db/redis';

export interface SseStreamOptions {
  channel: string;
  /** Heartbeat interval (ms) to keep proxies from idling out the SSE. */
  heartbeatMs?: number;
}

export function buildSseResponse({ channel, heartbeatMs = 15_000 }: SseStreamOptions) {
  const encoder = new TextEncoder();
  let closed = false;
  let heartbeat: NodeJS.Timeout | null = null;
  let unsubscribed = false;
  let sub: ReturnType<typeof getSub> | null = null;
  let onMessage: ((c: string, m: string) => void) | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (line: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(line));
        } catch {
          /* ignore — controller closed */
        }
      };

      enqueue(`retry: 1500\n\n`);
      enqueue(`event: hello\ndata: ${JSON.stringify({ ok: true, channel })}\n\n`);

      sub = getSub();
      onMessage = (c: string, m: string) => {
        if (c !== channel) return;
        enqueue(`event: message\ndata: ${m}\n\n`);
      };
      sub.on('message', onMessage);
      await sub.subscribe(channel);

      heartbeat = setInterval(() => {
        enqueue(`event: ping\ndata: ${Date.now()}\n\n`);
      }, heartbeatMs);
    },
    async cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (!unsubscribed && sub) {
        unsubscribed = true;
        try {
          if (onMessage) sub.off('message', onMessage);
          await sub.unsubscribe(channel);
        } catch {
          /* ignore */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export function missionChannel(id: string) {
  return channels.mission(id);
}

export function agentChannel(id: string) {
  return channels.agent(id);
}
