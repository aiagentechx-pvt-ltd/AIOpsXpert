import { describe, expect, it } from 'vitest';
import { DetectorSelector, profile } from './detector-selector';

describe('DetectorSelector', () => {
  const sel = new DetectorSelector();

  it('picks robust_z for clean normal-ish data', () => {
    const values = Array.from({ length: 200 }, (_, i) => 50 + 2 * Math.sin(i / 10));
    expect(sel.selectFor(values)).toBe('robust_z');
  });

  it('picks log_robust_z for skewed positive data', () => {
    // Right-skewed: most small values, a long right tail.
    const values: number[] = [];
    for (let i = 0; i < 200; i++) {
      values.push(Math.exp(Math.random() * 2));
    }
    // Inject extreme tail to push skewness > 1.5
    for (let i = 0; i < 5; i++) values.push(50 + i * 10);
    const picked = sel.selectFor(values);
    expect(['log_robust_z', 'percentile']).toContain(picked);
  });

  it('picks percentile for very long-tailed data', () => {
    const values: number[] = [];
    for (let i = 0; i < 200; i++) values.push(50 + Math.random());
    for (let i = 0; i < 3; i++) values.push(1_000_000); // extreme kurtosis
    expect(sel.selectFor(values)).toBe('percentile');
  });

  it('picks cluster_percentile for obvious bimodality', () => {
    const values: number[] = [];
    for (let i = 0; i < 100; i++) values.push(10 + Math.random()); // mode A
    for (let i = 0; i < 100; i++) values.push(90 + Math.random()); // mode B
    expect(sel.selectFor(values)).toBe('cluster_percentile');
  });

  it('profile() reports basic distribution stats', () => {
    const stats = profile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(stats.n).toBe(10);
    expect(stats.mean).toBeCloseTo(5.5, 5);
    expect(stats.isAllPositive).toBe(true);
  });
});
