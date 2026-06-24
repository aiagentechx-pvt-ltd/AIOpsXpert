import { describe, expect, it } from 'vitest';
import { OperatingStateClassifier } from './operating-state';

describe('OperatingStateClassifier', () => {
  const clf = new OperatingStateClassifier();

  it('separates synthetic idle vs load into clusters', () => {
    const points: number[][] = [];
    for (let i = 0; i < 50; i++) points.push([1 + Math.random() * 0.5, 0.1 + Math.random() * 0.1]); // idle
    for (let i = 0; i < 50; i++) points.push([10 + Math.random() * 0.5, 0.8 + Math.random() * 0.2]); // load
    const clusters = clf.fit(points, [2, 5]);
    expect(clusters.length).toBeGreaterThanOrEqual(2);
    // Centroids should be roughly at (1, 0.1) and (10, 0.8) — but order isn't guaranteed.
    const xs = clusters.map((c) => c.centroid[0]).sort((a, b) => a - b);
    expect(xs[0]).toBeLessThan(3);
    expect(xs[xs.length - 1]).toBeGreaterThan(8);
  });

  it('classify() picks the nearest centroid', () => {
    const clusters = [
      { label: 'idle', centroid: [1, 0.1], size: 50 },
      { label: 'load', centroid: [10, 0.8], size: 50 },
    ];
    expect(clf.classify([0.9, 0.05], clusters)).toBe('idle');
    expect(clf.classify([12, 0.7], clusters)).toBe('load');
  });
});
