import { describe, expect, it } from 'vitest';
import { EwmaTracker } from './ewma';

describe('EwmaTracker', () => {
  it('seeds mean with the first observation', () => {
    const t = new EwmaTracker(0.1);
    const snap = t.update(42);
    expect(snap.mean).toBe(42);
    expect(snap.variance).toBe(0);
    expect(snap.sampleCount).toBe(1);
  });

  it('converges toward the mean of a stationary series', () => {
    const t = new EwmaTracker(0.2);
    for (let i = 0; i < 200; i++) t.update(10);
    const snap = t.snapshot();
    expect(snap.mean).toBeCloseTo(10, 5);
    expect(snap.variance).toBeCloseTo(0, 5);
  });

  it('tracks a step change with decay', () => {
    const t = new EwmaTracker(0.5);
    for (let i = 0; i < 50; i++) t.update(0);
    for (let i = 0; i < 5; i++) t.update(10);
    const snap = t.snapshot();
    expect(snap.mean).toBeGreaterThan(5);
    expect(snap.mean).toBeLessThan(10);
  });

  it('rejects out-of-range alpha', () => {
    expect(() => new EwmaTracker(0)).toThrow();
    expect(() => new EwmaTracker(1)).toThrow();
    expect(() => new EwmaTracker(-0.1)).toThrow();
  });
});
