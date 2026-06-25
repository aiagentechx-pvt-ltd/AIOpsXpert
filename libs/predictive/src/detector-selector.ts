/**
 * Picks the right detector for a metric by profiling its empirical distribution.
 *
 *   normal-ish (low skew, ~3 kurtosis)         → robust_z
 *   right-skewed (positive skew + positive values) → log_robust_z
 *   bimodal (>1 cluster by simple gap test)    → cluster_percentile
 *   long-tail (extreme kurtosis)               → percentile
 *
 * Idempotent within a 24h window when paired with a config-persistence layer
 * — the pipeline service caches the choice and only re-profiles when the
 * configured TTL is exceeded.
 */

import type { DetectorKind } from '@aiopsxpert/domain';

export interface DistributionStats {
  n: number;
  mean: number;
  stdDev: number;
  skewness: number;
  kurtosis: number;
  isAllPositive: boolean;
  /** Simple gap test for bimodality — count of "gaps" in a sorted histogram. */
  modalityScore: number;
}

export function profile(values: number[]): DistributionStats {
  const n = values.length;
  if (n < 5) {
    return { n, mean: 0, stdDev: 0, skewness: 0, kurtosis: 3, isAllPositive: values.every((v) => v > 0), modalityScore: 1 };
  }
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  let skew = 0;
  let kurt = 0;
  if (stdDev > 0) {
    skew = values.reduce((a, b) => a + ((b - mean) / stdDev) ** 3, 0) / n;
    kurt = values.reduce((a, b) => a + ((b - mean) / stdDev) ** 4, 0) / n;
  }
  return {
    n,
    mean,
    stdDev,
    skewness: skew,
    kurtosis: kurt,
    isAllPositive: values.every((v) => v > 0),
    modalityScore: countModes(values),
  };
}

function countModes(values: number[]): number {
  if (values.length < 20) return 1;
  // Bin into 10 buckets between min and max; count distinct regions separated
  // by gaps. A region must contain at least 5% of values to be significant.
  // This detects bimodality even when peaks fall at the histogram boundaries.
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (max === min) return 1;
  const bins = new Array<number>(10).fill(0);
  for (const v of values) {
    const idx = Math.min(9, Math.floor(((v - min) / (max - min)) * 10));
    bins[idx]++;
  }
  const minRegionSize = values.length / 20;
  let modes = 0;
  let inRegion = false;
  for (const count of bins) {
    if (count >= minRegionSize && !inRegion) {
      modes++;
      inRegion = true;
    } else if (count < minRegionSize) {
      inRegion = false;
    }
  }
  return Math.max(1, modes);
}

export class DetectorSelector {
  selectFor(values: number[]): DetectorKind {
    const stats = profile(values);
    if (stats.modalityScore >= 2) return 'cluster_percentile';
    if (stats.kurtosis > 8) return 'percentile';
    if (stats.skewness > 1.5 && stats.isAllPositive) return 'log_robust_z';
    return 'robust_z';
  }
}
