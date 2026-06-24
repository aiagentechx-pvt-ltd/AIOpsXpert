import { describe, expect, it } from 'vitest';
import { KsDriftDetector } from './drift-detector';

function gaussian(n: number, mean: number, sigma: number, seed: number): number[] {
  // Tiny deterministic LCG so tests are reproducible.
  let s = seed;
  const rng = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    // Box–Muller
    const u1 = rng() || 1e-9;
    const u2 = rng();
    out.push(mean + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2));
  }
  return out;
}

describe('KsDriftDetector', () => {
  const det = new KsDriftDetector();

  it('returns high p-value for identical distributions', () => {
    const a = gaussian(200, 0, 1, 7);
    const b = gaussian(200, 0, 1, 19);
    const { pValue } = det.detect(a, b);
    expect(pValue).toBeGreaterThan(0.05);
  });

  it('returns low p-value for shifted distributions', () => {
    const a = gaussian(200, 0, 1, 7);
    const b = gaussian(200, 3, 1, 19);
    const { statistic, pValue } = det.detect(a, b);
    expect(statistic).toBeGreaterThan(0.4);
    expect(pValue).toBeLessThan(1e-5);
  });

  it('handles a hand-derived 2-sample case', () => {
    // a vs b where every a < every b → D = 1 → p ≈ 0
    const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const b = [100, 101, 102, 103, 104, 105, 106, 107, 108, 109];
    const { statistic, pValue } = det.detect(a, b);
    expect(statistic).toBe(1);
    expect(pValue).toBeLessThan(0.001);
  });

  it('returns trivial answer on empty input', () => {
    expect(det.detect([], [1, 2, 3])).toEqual({ statistic: 0, pValue: 1 });
    expect(det.detect([1, 2, 3], [])).toEqual({ statistic: 0, pValue: 1 });
  });
});
