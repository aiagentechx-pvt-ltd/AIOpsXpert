import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { RootCauseClassifierService } from './root-cause-classifier.service';
import {
  ASSET_BASELINE_V2_REPOSITORY,
  AssetBaselineV2,
  AssetBaselineV2Repository,
  DETECTOR_CONFIG_V2_REPOSITORY,
  DetectorConfigV2,
  DetectorConfigV2Repository,
  DRIFT_EVENT_REPOSITORY,
  DriftEventRepository,
  EVENT_BUS,
  EventBus,
  StandardEventType,
} from '@aiopsxpert/domain';
import {
  BaselineResetService,
  EwmaTracker,
  KsDriftDetector,
  LogRobustZDetector,
  PercentileDetector,
  RobustZDetector,
} from '@aiopsxpert/predictive';
import { createId } from '@aiopsxpert/utils';

/**
 * Predictive V2 pipeline — the production-grade anomaly path.
 *
 * Feature-gated by `process.env.PREDICTIVE_V2_ENABLED === 'true'`. When the
 * flag is off, the v1 `AnomalyAnalysisService` keeps running unchanged and
 * this service stays a passive subscriber.
 *
 * Flow per reading:
 *   1. Look up the (asset, type, shift, day_type, op_state) baseline.
 *   2. Pick the configured detector and score the reading.
 *   3. If anomalous → publish `AnomalyDetected` (same event shape as v1 so
 *      downstream consumers don't have to change).
 *   4. Update the EWMA mean / variance on the baseline.
 *
 * Drift detection and the per-metric detector selector are exposed as
 * methods callable from a cron (see PredictiveCronService).
 */
@Injectable()
export class AnomalyPipelineService {
  private readonly logger = new Logger(AnomalyPipelineService.name);
  private readonly resetService: BaselineResetService;
  private readonly drift = new KsDriftDetector();

  constructor(
    @Inject(ASSET_BASELINE_V2_REPOSITORY)
    private readonly baselineRepo: AssetBaselineV2Repository,
    @Inject(DETECTOR_CONFIG_V2_REPOSITORY)
    private readonly detectorConfigRepo: DetectorConfigV2Repository,
    @Inject(DRIFT_EVENT_REPOSITORY)
    private readonly driftRepo: DriftEventRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Optional() private readonly rootCauseClassifier?: RootCauseClassifierService,
  ) {
    this.resetService = new BaselineResetService(this.baselineRepo);
  }

  isEnabled(): boolean {
    return process.env.PREDICTIVE_V2_ENABLED === 'true';
  }

  async processReading(input: {
    tenantId: string;
    assetId: string;
    readingType: string;
    value: number;
    timestamp: Date;
    shiftId?: string;
    dayType?: AssetBaselineV2['dayType'];
  }): Promise<{ anomaly: boolean; score: number } | null> {
    if (!this.isEnabled()) return null;

    const dayType = input.dayType ?? this.inferDayType(input.timestamp);
    const baseline = await this.baselineRepo.findOne({
      tenantId: input.tenantId,
      assetId: input.assetId,
      readingType: input.readingType,
      shiftId: input.shiftId,
      dayType,
    });

    if (!baseline) {
      // No baseline yet — seed an empty one and skip scoring (cold start).
      await this.baselineRepo.upsert({
        id: createId('baseline'),
        tenantId: input.tenantId,
        assetId: input.assetId,
        readingType: input.readingType,
        shiftId: input.shiftId,
        dayType,
        ewmaMean: input.value,
        ewmaVariance: 0,
        mad: 0,
        median: input.value,
        p99: input.value,
        p01: input.value,
        decayFactor: 0.05,
        sampleCount: 1,
        updatedAt: new Date(),
      });
      return null;
    }

    const config = await this.detectorConfigRepo.findOne(input.tenantId, input.assetId, input.readingType);
    const result = this.score(input.value, baseline, config);

    // EWMA update on the baseline
    const tracker = new EwmaTracker(baseline.decayFactor, {
      mean: baseline.ewmaMean,
      variance: baseline.ewmaVariance,
      sampleCount: baseline.sampleCount,
    });
    const snap = tracker.update(input.value);
    await this.baselineRepo.upsert({
      ...baseline,
      ewmaMean: snap.mean,
      ewmaVariance: snap.variance,
      sampleCount: snap.sampleCount,
      updatedAt: new Date(),
    });

    if (result.isAnomaly) {
      const rootCause = this.rootCauseClassifier?.classify(input.readingType, result.score);
      await this.eventBus.publish({
        tenantId: input.tenantId,
        eventType: 'AnomalyDetected' as StandardEventType,
        sourceSystem: 'PredictiveV2',
        payload: {
          assetId: input.assetId,
          readingType: input.readingType,
          value: input.value,
          score: result.score,
          reason: result.reason,
          baselineId: baseline.id,
          rootCause: rootCause?.rootCause || null,
          rootCauseCategory: rootCause?.category || null,
          estimatedTimeToFixMinutes: rootCause?.timeToFixMinutes || null,
          recommendedAction: rootCause?.recommendedAction || null,
          rootCauseConfidence: rootCause?.confidence || null,
        },
      });
    }

    return { anomaly: result.isAnomaly, score: result.score };
  }

  /**
   * Reset hook for event-bus subscribers. Subscribe to pm.completed,
   * downtime.resolved, asset.transferred in the module's @Module() decorator
   * (via an OnEvent subscriber pattern) and call this for the affected asset.
   */
  async onOperationalEvent(tenantId: string, assetId: string, scope: 'all' | { readingType: string } = 'all'): Promise<void> {
    if (!this.isEnabled()) return;
    const result = await this.resetService.resetForAsset(tenantId, assetId, scope);
    this.logger.log(`Reset ${result.resetCount} baselines for asset ${assetId} after operational event.`);
  }

  /**
   * Drift detection invoked by the cron service. Compares the recent EWMA
   * snapshot against a longer-window sample, persists a DriftEvent if the
   * KS p-value is below the threshold.
   */
  async checkDriftForBaseline(baseline: AssetBaselineV2, recent: number[], baselineWindow: number[]): Promise<void> {
    if (recent.length < 30 || baselineWindow.length < 30) return;
    const { statistic, pValue } = this.drift.detect(recent, baselineWindow);
    if (pValue < 0.01) {
      await this.driftRepo.save({
        id: createId('drift'),
        tenantId: baseline.tenantId,
        assetId: baseline.assetId,
        readingType: baseline.readingType,
        baselineId: baseline.id,
        ksStatistic: statistic,
        pValue,
        detectedAt: new Date(),
        retrainQueued: true,
      });
      this.logger.warn(`Drift detected for ${baseline.assetId}/${baseline.readingType}: D=${statistic.toFixed(3)}, p=${pValue.toExponential(2)}`);
    }
  }

  private score(value: number, baseline: AssetBaselineV2, config: DetectorConfigV2 | null): { isAnomaly: boolean; score: number; reason: string } {
    const kind = config?.detectorKind ?? 'robust_z';
    const threshold = config?.thresholdValue ?? 3.5;
    if (kind === 'robust_z') {
      return new RobustZDetector(threshold).detect(value, { median: baseline.median, mad: baseline.mad });
    }
    if (kind === 'log_robust_z') {
      return new LogRobustZDetector(threshold).detect(value, { median: baseline.median, mad: baseline.mad });
    }
    return new PercentileDetector().detect(value, { p99: baseline.p99, p01: baseline.p01 });
  }

  private inferDayType(timestamp: Date): AssetBaselineV2['dayType'] {
    const day = timestamp.getDay();
    return day === 0 || day === 6 ? 'weekend' : 'weekday';
  }
}
