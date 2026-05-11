/**
 * Tiny in-house statistics helpers (kept dep-free).
 */

export function mean(xs: number[]): number {
  if (xs.length === 0) return NaN;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

export function variance(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) ** 2;
  return s / (xs.length - 1);
}

export function stdev(xs: number[]): number {
  return Math.sqrt(variance(xs));
}

export function welchT(a: number[], b: number[]): { t: number; df: number; pApprox: number } {
  if (a.length < 2 || b.length < 2) return { t: 0, df: 0, pApprox: 1 };
  const ma = mean(a);
  const mb = mean(b);
  const va = variance(a);
  const vb = variance(b);
  const t = (ma - mb) / Math.sqrt(va / a.length + vb / b.length);
  const df =
    (va / a.length + vb / b.length) ** 2 /
    ((va / a.length) ** 2 / (a.length - 1) + (vb / b.length) ** 2 / (b.length - 1));
  return { t, df, pApprox: pValueApprox(Math.abs(t), df) };
}

/**
 * Quick two-sided p-value approximation via a simple Cornish-Fisher style cap.
 * For demo purposes (we surface t and df separately).
 */
function pValueApprox(absT: number, df: number): number {
  if (!Number.isFinite(absT) || df <= 0) return 1;
  const z = absT * (1 - 1 / (4 * df));
  const v = 1 - 0.5 * (1 + erfApprox(z / Math.SQRT2));
  return Math.max(1e-6, Math.min(1, 2 * v));
}

function erfApprox(x: number): number {
  const sign = Math.sign(x);
  const ax = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1.0 / (1.0 + p * ax);
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return sign * y;
}

export function pearson(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const mx = mean(xs.slice(0, n));
  const my = mean(ys.slice(0, n));
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  if (den === 0) return 0;
  return num / den;
}

export function zscore(value: number, xs: number[]): number {
  const m = mean(xs);
  const s = stdev(xs) || 1e-9;
  return (value - m) / s;
}

export function clampPct(x: number): number {
  return Math.max(0, Math.min(100, x));
}

/** Quadratic least-squares fit: y = a + b*x + c*x^2  */
export function quadFit(xs: number[], ys: number[]): { a: number; b: number; c: number; r2: number } {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return { a: ys[0] ?? 0, b: 0, c: 0, r2: 0 };
  // Build normal equations.
  let s0 = n,
    s1 = 0,
    s2 = 0,
    s3 = 0,
    s4 = 0;
  let t0 = 0,
    t1 = 0,
    t2 = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    const x2 = x * x;
    const x3 = x2 * x;
    const x4 = x2 * x2;
    s1 += x;
    s2 += x2;
    s3 += x3;
    s4 += x4;
    t0 += y;
    t1 += x * y;
    t2 += x2 * y;
  }
  // Solve 3x3
  const m = [
    [s0, s1, s2],
    [s1, s2, s3],
    [s2, s3, s4],
  ];
  const v = [t0, t1, t2];
  const sol = solve3x3(m, v);
  const [a, b, c] = sol;
  const ymean = mean(ys);
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const yi = ys[i];
    const yp = a + b * xs[i] + c * xs[i] * xs[i];
    ssRes += (yi - yp) ** 2;
    ssTot += (yi - ymean) ** 2;
  }
  return { a, b, c, r2: ssTot === 0 ? 1 : 1 - ssRes / ssTot };
}

function solve3x3(m: number[][], v: number[]): [number, number, number] {
  const det =
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  if (Math.abs(det) < 1e-12) return [0, 0, 0];
  const detX =
    v[0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (v[1] * m[2][2] - m[1][2] * v[2]) +
    m[0][2] * (v[1] * m[2][1] - m[1][1] * v[2]);
  const detY =
    m[0][0] * (v[1] * m[2][2] - m[1][2] * v[2]) -
    v[0] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * v[2] - v[1] * m[2][0]);
  const detZ =
    m[0][0] * (m[1][1] * v[2] - v[1] * m[2][1]) -
    m[0][1] * (m[1][0] * v[2] - v[1] * m[2][0]) +
    v[0] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  return [detX / det, detY / det, detZ / det];
}
