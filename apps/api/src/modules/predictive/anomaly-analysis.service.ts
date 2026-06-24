import { Injectable, Inject, Logger, Optional } from '@nestjs/common';
import {
  SENSOR_READING_REPOSITORY,
  SensorReadingRepository,
  EVENT_BUS,
  EventBus,
  AnomalyDetection
} from '@aiopsxpert/domain';
import { AnomalyDetector } from '@aiopsxpert/predictive';
import { createId } from '@aiopsxpert/utils';
import { MetricsService } from '../../common/metrics/metrics.service';

@Injectable()
export class AnomalyAnalysisService {
  private readonly logger = new Logger(AnomalyAnalysisService.name);
  private detector = new AnomalyDetector();

  constructor(
    @Inject(SENSOR_READING_REPOSITORY)
    private readonly readingRepo: SensorReadingRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Optional() private readonly metrics?: MetricsService,
  ) {}

  async detectAnomalies(tenantId: string, assetId: string, readingType: string, value: number): Promise<AnomalyDetection | null> {
    const endTimer = this.metrics?.inferenceLatency.startTimer({ tenant: tenantId, feature: 'anomaly' });
    // In a real system, we'd fetch the specific baseline for this asset/type
    // Mock baseline for demonstration
    const baseline = { mean: 5.0, stdDev: 1.2 };

    const result = this.detector.detect(value, baseline);

    if (result.isAnomaly) {
      const anomaly: AnomalyDetection = {
        id: createId('anom'),
        tenantId,
        assetId,
        readingType,
        anomalyScore: result.score,
        isAnomaly: true,
        detectedAt: new Date(),
        readingValue: value,
        expectedValue: result.expectedValue,
        confidence: result.confidence
      };

      this.logger.warn(`Anomaly detected! Asset ${assetId}, Type ${readingType}, Value ${value} (Expected ~${result.expectedValue})`);

      await this.eventBus.publish({
        tenantId,
        eventType: 'AnomalyDetected',
        sourceSystem: 'PredictiveEngine',
        payload: anomaly
      });

      endTimer?.();
      return anomaly;
    }

    endTimer?.();
    return null;
  }
}
