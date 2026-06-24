import { describe, expect, it } from 'vitest';
import { LogRobustZDetector, PercentileDetector, RobustZDetector } from './robust-detector';

describe('RobustZDetector', () => {
  it('flags a 5-sigma outlier on clean data', () => {
    const median = 100;
    const mad = 2; // ≈3 σ
    const det = new RobustZDetector(3.5);
    expect(det.detect(120, { median, mad }).isAnomaly).toBe(true);
  });

  it('does NOT flag a value within threshold', () => {
    const det = new RobustZDetector(3.5);
    expect(det.detect(103, { median: 100, mad: 2 }).isAnomaly).toBe(false);
  });

  it('is robust to a 10% outlier-contaminated baseline (MAD survives, σ would not)', () => {
    // Build a sample of 100 clean points + 10 huge outliers.
    const clean: number[] = [];
    for (let i = 0; i < 100; i++) clean.push(100 + Math.sin(i));
    for (let i = 0; i < 10; i++) clean.push(10_000); // would blow σ apart
    const sorted = [...clean].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const mad = medianAbsDev(clean, median);
    expect(mad).toBeLessThan(5); // outliers did NOT dominate MAD
    // A truly anomalous point (e.g. 130) should still flag.
    const det = new RobustZDetector(3.5);
    expect(det.detect(130, { median, mad }).isAnomaly).toBe(true);
  });

  it('returns score 0 for non-finite input', () => {
    expect(new RobustZDetector().detect(NaN, { median: 0, mad: 1 }).isAnomaly).toBe(false);
  });

  it('treats any deviation as suspicious when MAD is zero', () => {
    const det = new RobustZDetector();
    expect(det.detect(5, { median: 4, mad: 0 }).isAnomaly).toBe(true);
    expect(det.detect(4, { median: 4, mad: 0 }).isAnomaly).toBe(false);
  });
});

describe('LogRobustZDetector', () => {
  it('flags an outlier in log-space for skewed positive data', () => {
    const det = new LogRobustZDetector(3.5);
    // Log domain: median=ln(10)≈2.3, mad small → log(1000) is way out.
    expect(det.detect(1000, { median: 10, mad: 0.2 }).isAnomaly).toBe(true);
  });

  it('rejects non-positive values', () => {
    const det = new LogRobustZDetector();
    expect(det.detect(0, { median: 10, mad: 0.2 }).isAnomaly).toBe(false);
    expect(det.detect(-5, { median: 10, mad: 0.2 }).isAnomaly).toBe(false);
  });
});

describe('PercentileDetector', () => {
  it('flags values above p99 or below p01', () => {
    const det = new PercentileDetector();
    expect(det.detect(101, { p99: 100, p01: 0 }).isAnomaly).toBe(true);
    expect(det.detect(-1, { p99: 100, p01: 0 }).isAnomaly).toBe(true);
    expect(det.detect(50, { p99: 100, p01: 0 }).isAnomaly).toBe(false);
  });
});

function medianAbsDev(values: number[], median: number): number {
  const dev = values.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  return dev[Math.floor(dev.length / 2)];
}
