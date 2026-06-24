/**
 * Exponentially-weighted moving average + variance.
 *
 * Why EWMA instead of fixed-window: industrial telemetry has no natural
 * window boundary. A 7-day rolling z-score creates a cliff at midnight that
 * masks slow trends and amplifies sensor noise. EWMA gives a continuously-
 * updating baseline tunable per metric — vibration wants a fast-moving
 * baseline (α ≈ 0.05), ambient temperature wants a very slow one (α ≈ 0.005).
 *
 * Variance is maintained with the same decay using Welford-style online
 * update against the EWMA mean, so the pair stays internally consistent.
 */

export interface EwmaSnapshot {
  mean: number;
  variance: number;
  sampleCount: number;
}

export class EwmaTracker {
  private _mean: number;
  private _variance: number;
  private _count: number;

  constructor(
    public readonly alpha: number,
    initial?: EwmaSnapshot,
  ) {
    if (alpha <= 0 || alpha >= 1) {
      throw new Error(`EwmaTracker alpha must be in (0, 1), got ${alpha}`);
    }
    this._mean = initial?.mean ?? 0;
    this._variance = initial?.variance ?? 0;
    this._count = initial?.sampleCount ?? 0;
  }

  update(value: number): EwmaSnapshot {
    this._count++;
    if (this._count === 1) {
      this._mean = value;
      this._variance = 0;
      return this.snapshot();
    }
    const delta = value - this._mean;
    this._mean = this._mean + this.alpha * delta;
    // EW variance using the prior mean — converges to true variance for stationary series.
    this._variance = (1 - this.alpha) * (this._variance + this.alpha * delta * delta);
    return this.snapshot();
  }

  snapshot(): EwmaSnapshot {
    return { mean: this._mean, variance: this._variance, sampleCount: this._count };
  }

  reset(): void {
    this._mean = 0;
    this._variance = 0;
    this._count = 0;
  }
}
