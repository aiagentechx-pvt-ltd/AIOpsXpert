/**
 * Detectors. Each takes a single reading + a baseline snapshot and returns
 * `{ isAnomaly, score, reason }`. Score is a normalised magnitude — the
 * pipeline only inspects `isAnomaly`, but downstream UI uses score for sort.
 *
 * Robust-z is the safe default. Plain z-score over raw readings is wrong for
 * industrial telemetry — a single outlier inflates σ, and the next 50 real
 * outliers look benign. MAD-based z is robust to ~50% contamination.
 *
 * The Phase 4 review (§6 anomaly detection design) calls for four detector
 * variants picked per metric by a profiler; this file owns the four.
 */

export interface DetectionResult {
  isAnomaly: boolean;
  score: number;
  reason: string;
}

export interface RobustBaseline {
  median: number;
  mad: number;
}

export interface PercentileBaseline {
  p99: number;
  p01: number;
}

/**
 * MAD scaled by 1.4826 so values are ~comparable to σ for normal data.
 * Threshold 3.5 is the conventional "Iglewicz–Hoaglin" cut.
 */
export class RobustZDetector {
  constructor(private readonly threshold: number = 3.5) {}

  detect(value: number, baseline: RobustBaseline): DetectionResult {
    if (!Number.isFinite(value)) return { isAnomaly: false, score: 0, reason: 'non-finite value' };
    if (baseline.mad === 0) {
      // No spread → treat any deviation as suspicious but not anomalous
      const off = value !== baseline.median;
      return {
        isAnomaly: off,
        score: off ? 1 : 0,
        reason: off ? 'baseline has zero spread; any deviation is suspicious' : 'value equals median',
      };
    }
    const z = Math.abs(value - baseline.median) / (1.4826 * baseline.mad);
    return {
      isAnomaly: z > this.threshold,
      score: z,
      reason: `robust-z ${z.toFixed(2)} vs threshold ${this.threshold}`,
    };
  }
}

/**
 * Log-transform then robust-z. Use when the distribution is right-skewed
 * (vibration RMS, runtime, kWh) — the log domain makes the tail look more
 * symmetric and the robust-z assumption holds again.
 */
export class LogRobustZDetector {
  constructor(private readonly threshold: number = 3.5) {}

  detect(value: number, baseline: RobustBaseline): DetectionResult {
    if (value <= 0) {
      return { isAnomaly: false, score: 0, reason: 'log-robust-z requires positive values' };
    }
    const logValue = Math.log(value);
    const logBaseline = { median: baseline.median > 0 ? Math.log(baseline.median) : 0, mad: baseline.mad };
    return new RobustZDetector(this.threshold).detect(logValue, logBaseline);
  }
}

/**
 * Pure-percentile detector — anomaly when value is above p99 or below p01.
 * Best fit for very long-tailed distributions where even MAD-based z would
 * still be unstable.
 */
export class PercentileDetector {
  detect(value: number, baseline: PercentileBaseline): DetectionResult {
    if (value > baseline.p99) {
      return { isAnomaly: true, score: 1, reason: `value ${value} > p99 ${baseline.p99}` };
    }
    if (value < baseline.p01) {
      return { isAnomaly: true, score: 1, reason: `value ${value} < p01 ${baseline.p01}` };
    }
    return { isAnomaly: false, score: 0, reason: 'within p01–p99' };
  }
}

/**
 * Cluster-percentile detector — variant for bimodal/multi-modal metrics.
 * Caller is responsible for picking the right per-cluster baseline (looked
 * up by `operatingStateId`); this detector just runs the percentile check.
 */
export class ClusterPercentileDetector {
  constructor(private readonly inner = new PercentileDetector()) {}
  detect(value: number, baseline: PercentileBaseline): DetectionResult {
    return this.inner.detect(value, baseline);
  }
}
