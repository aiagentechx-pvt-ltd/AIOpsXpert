/**
 * Two-sample Kolmogorov–Smirnov drift detector.
 *
 * Compares the empirical CDF of a recent window against a baseline window
 * and returns the KS statistic D + an asymptotic p-value. When p < 0.01 the
 * pipeline records a `DriftEvent` and queues a baseline refresh.
 *
 * Pure-TS implementation — no scipy dependency. The asymptotic p-value uses
 * the Kolmogorov distribution survival function approximation, which is
 * accurate for n ≥ 30 (we'd never run drift detection on smaller samples
 * anyway — variance dominates and false positives explode).
 */

export interface KsResult {
  statistic: number;
  pValue: number;
}

export class KsDriftDetector {
  detect(recent: number[], baseline: number[]): KsResult {
    if (recent.length === 0 || baseline.length === 0) {
      return { statistic: 0, pValue: 1 };
    }
    const sortedRecent = [...recent].sort((a, b) => a - b);
    const sortedBaseline = [...baseline].sort((a, b) => a - b);
    const D = ksStatistic(sortedRecent, sortedBaseline);
    const n = recent.length;
    const m = baseline.length;
    const en = Math.sqrt((n * m) / (n + m));
    const lambda = (en + 0.12 + 0.11 / en) * D;
    const p = kolmogorovSurvival(lambda);
    return { statistic: D, pValue: p };
  }
}

function ksStatistic(a: number[], b: number[]): number {
  let i = 0;
  let j = 0;
  let D = 0;
  let cdfA = 0;
  let cdfB = 0;
  const n = a.length;
  const m = b.length;
  while (i < n && j < m) {
    const x = a[i];
    const y = b[j];
    if (x <= y) {
      i++;
      cdfA = i / n;
    }
    if (y <= x) {
      j++;
      cdfB = j / m;
    }
    const diff = Math.abs(cdfA - cdfB);
    if (diff > D) D = diff;
  }
  return D;
}

/**
 * Q_KS(λ) = 2 Σ (−1)^(k−1) exp(−2 k² λ²)
 *
 * Converges quickly; truncating at k = 100 is overkill but cheap.
 */
function kolmogorovSurvival(lambda: number): number {
  if (lambda <= 0) return 1;
  let sum = 0;
  for (let k = 1; k <= 100; k++) {
    const term = 2 * (k % 2 === 1 ? 1 : -1) * Math.exp(-2 * k * k * lambda * lambda);
    sum += term;
    if (Math.abs(term) < 1e-12) break;
  }
  return Math.max(0, Math.min(1, sum));
}
