'use client';

import { useEffect, useRef } from 'react';

/**
 * Subscribe to a server-sent-events endpoint. Auto-reconnect on close.
 */
export function useSse<T = any>(
  url: string | null,
  onEvent: (data: T, eventName: string) => void,
) {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!url) return;
    let es = new EventSource(url);
    let closed = false;

    const onMessage = (e: MessageEvent) => {
      try {
        handlerRef.current(JSON.parse(e.data), 'message');
      } catch {
        /* ignore */
      }
    };
    const onPing = (_e: MessageEvent) => {
      // keepalive
    };
    const onHello = (e: MessageEvent) => {
      try {
        handlerRef.current(JSON.parse(e.data), 'hello');
      } catch {
        /* ignore */
      }
    };
    const onError = () => {
      if (closed) return;
      es.close();
      setTimeout(() => {
        if (closed) return;
        es = new EventSource(url);
        attach(es);
      }, 1500);
    };
    const attach = (e: EventSource) => {
      e.addEventListener('message', onMessage);
      e.addEventListener('ping', onPing);
      e.addEventListener('hello', onHello);
      e.addEventListener('error', onError);
    };
    attach(es);
    return () => {
      closed = true;
      es.close();
    };
  }, [url]);
}
