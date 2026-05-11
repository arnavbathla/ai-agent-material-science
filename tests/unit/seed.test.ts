import { describe, expect, it } from 'vitest';
import { buildSeed, summarizeSeed } from '@/lib/seed/line-2-scrap';

describe('Line-2 scrap seed', () => {
  it('produces the expected entity counts', () => {
    const s = buildSeed();
    expect(s.materialBatches.length).toBe(5);
    expect(s.processRuns.length).toBe(12);
    expect(s.electrodeRolls.length).toBe(8);
    expect(s.cellLots.length).toBe(6);
    expect(s.fieldOutcomes.length).toBe(4);
  });

  it('shows the expected pre/post-maintenance shift', () => {
    const s = buildSeed();
    const sum = summarizeSeed(s);
    expect(sum.meanShearPre).toBeGreaterThan(sum.meanShearPost);
    expect(sum.meanShearPre - sum.meanShearPost).toBeGreaterThan(0.2);
    expect(sum.meanAdhPre).toBeGreaterThan(sum.meanAdhPost + 50);
    expect(sum.scrapPost - sum.scrapPre).toBeGreaterThan(5);
  });

  it('flags CB-17 D90 as out-of-family', () => {
    const s = buildSeed();
    const cb = s.materialBatches.find((b) => b.batchCode === 'CB-17')!;
    expect(cb.particleSizeD90).toBeGreaterThan(120);
  });
});
