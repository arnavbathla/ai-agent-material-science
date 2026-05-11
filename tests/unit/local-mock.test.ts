import { describe, expect, it, beforeAll } from 'vitest';
import { LocalMockProvider, _internalMockState } from '@/lib/model-providers/local-mock';
import '@/lib/agent-runtime/templates';

describe('LocalMockProvider', () => {
  beforeAll(() => {
    process.env.MOCK_PROVIDER_SIMULATE_LATENCY = 'false';
  });

  it('registers a script for every agent template', () => {
    const { registeredScripts } = _internalMockState();
    for (const id of [
      'root_cause',
      'supplier_batch',
      'process_telemetry',
      'vision',
      'degradation',
      'next_best_experiment',
      'process_window',
      'qualification',
      'mission_synthesizer',
    ]) {
      expect(registeredScripts).toContain(id);
    }
  });

  it('streams deterministic tool calls for the root_cause script', async () => {
    const provider = new LocalMockProvider();
    const stream = provider.stream('mock-materials-1', {
      messages: [{ role: 'user', content: 'Investigate Line 2 scrap' }],
      tools: [],
      meta: { agentType: 'root_cause', projectId: 'p1', missionId: 'm1', iteration: 0 },
    });
    const events: string[] = [];
    let toolCalls = 0;
    let finished = false;
    for await (const e of stream) {
      events.push(e.kind);
      if (e.kind === 'tool_call') toolCalls++;
      if (e.kind === 'finish') finished = true;
    }
    expect(toolCalls).toBeGreaterThan(0);
    expect(finished).toBe(true);
    expect(events).toContain('text');
  });
});
