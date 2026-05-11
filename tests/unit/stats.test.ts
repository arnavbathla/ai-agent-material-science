import { describe, expect, it } from 'vitest';
import { mean, pearson, quadFit, stdev, welchT, zscore } from '@/lib/tools/stats';

describe('stats', () => {
  it('mean / stdev compute basic values', () => {
    expect(mean([1, 2, 3, 4])).toBeCloseTo(2.5, 6);
    expect(stdev([1, 2, 3, 4])).toBeCloseTo(1.290994, 4);
  });

  it('welchT detects shifted populations', () => {
    const a = [9.1, 8.9, 9.0, 9.2, 8.8];
    const b = [6.5, 6.7, 6.4, 6.6, 6.8];
    const r = welchT(a, b);
    expect(r.t).toBeGreaterThan(10);
    expect(r.pApprox).toBeLessThan(0.001);
  });

  it('pearson finds linear correlation', () => {
    const xs = [1, 2, 3, 4, 5];
    const ys = [2, 4, 6, 8, 10];
    expect(pearson(xs, ys)).toBeCloseTo(1, 6);
  });

  it('zscore returns 0 for the mean point', () => {
    expect(zscore(5, [1, 5, 9])).toBeCloseTo(0, 6);
  });

  it('quadFit recovers a quadratic accurately', () => {
    const xs = Array.from({ length: 30 }, (_, i) => i / 5);
    const ys = xs.map((x) => 1 + 2 * x + 0.5 * x * x);
    const { a, b, c, r2 } = quadFit(xs, ys);
    expect(a).toBeCloseTo(1, 4);
    expect(b).toBeCloseTo(2, 4);
    expect(c).toBeCloseTo(0.5, 4);
    expect(r2).toBeGreaterThan(0.9999);
  });
});
