import { Injectable, Inject, Logger } from '@nestjs/common';
import { 
  SENSOR_READING_REPOSITORY,
  SensorReadingRepository,
  CONDITION_THRESHOLD_REPOSITORY,
  ConditionThresholdRepository,
  SENSOR_ALERT_REPOSITORY,
  SensorAlertRepository,
  ASSET_HEALTH_REPOSITORY,
  AssetHealthRepository,
  SensorReading,
  EVENT_BUS,
  EventBus,
  StandardEventType
} from '@aiopsxpert/domain';
import { 
  ConditionAutomationEngine,
  HealthScoreCalculator,
  ThresholdEvaluator 
} from '@aiopsxpert/iot';
import { AnomalyAnalysisService } from '../predictive/anomaly-analysis.service';
import { createId } from '@aiopsxpert/utils';
import * as crypto from 'crypto';
import { MetricsService } from '../../common/metrics/metrics.service';

@Injectable()
export class IoTIngestionService {
  private readonly logger = new Logger(IoTIngestionService.name);

  constructor(
    @Inject(SENSOR_READING_REPOSITORY)
    private readonly readingRepo: SensorReadingRepository,
    @Inject(CONDITION_THRESHOLD_REPOSITORY)
    private readonly thresholdRepo: ConditionThresholdRepository,
    @Inject(SENSOR_ALERT_REPOSITORY)
    private readonly alertRepo: SensorAlertRepository,
    @Inject(ASSET_HEALTH_REPOSITORY)
    private readonly healthRepo: AssetHealthRepository,
    private readonly anomalyService: AnomalyAnalysisService,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    private readonly automationEngine: ConditionAutomationEngine,
    private readonly healthCalc: HealthScoreCalculator,
    private readonly thresholdEval: ThresholdEvaluator,
    private readonly metrics: MetricsService,
  ) {}

  async processReadings(tenantId: string, readings: SensorReading[]): Promise<void> {
    if (readings.length === 0) return;

    // 1. Save readings to TimescaleDB (TypeORM save handles upsert/duplicates if IDs are provided)
    // We filter out any potential duplicates that might have been processed in the same batch
    const uniqueReadings = Array.from(new Map(readings.map(r => [r.id, r])).values());
    
    await this.readingRepo.bulkInsert(uniqueReadings);
    this.metrics.ingestionRate.inc({ tenant: tenantId, protocol: 'mqtt' }, uniqueReadings.length);

    // 2. Group by asset for rule evaluation
    const byAsset = new Map<string, SensorReading[]>();
    for (const r of uniqueReadings) {
      if (!byAsset.has(r.assetId)) byAsset.set(r.assetId, []);
      byAsset.get(r.assetId)!.push(r);
    }

    // 3. Process each asset's readings
    for (const [assetId, assetReadings] of byAsset.entries()) {
      // Check for anomalies first
      for (const reading of assetReadings) {
        await this.anomalyService.detectAnomalies(tenantId, assetId, reading.readingType, reading.value);
      }

      await this.evaluateAssetConditions(tenantId, assetId, assetReadings);
      await this.updateAssetHealth(tenantId, assetId);
    }
  }

  private async evaluateAssetConditions(tenantId: string, assetId: string, readings: SensorReading[]) {
    const thresholds = await this.thresholdRepo.findByAsset(tenantId, assetId);
    if (thresholds.length === 0) return;

    for (const reading of readings) {
      const breach = this.thresholdEval.evaluate(reading, thresholds);
      
      if (breach && breach.isBreached) {
        // If it requires sustained duration, we need historical readings
        let shouldAlert = true;
        
        if (breach.threshold.sustainedDurationMinutes > 0) {
          const from = new Date(reading.timestamp.getTime() - breach.threshold.sustainedDurationMinutes * 60000);
          const history = await this.readingRepo.findByAsset(tenantId, assetId, from, reading.timestamp);
          shouldAlert = this.automationEngine.evaluateSustainedDuration(history, breach.threshold);
        }

        if (shouldAlert) {
          await this.triggerAlert(tenantId, reading, breach.threshold, breach.severity);
        }
      }
    }
  }

  private async triggerAlert(tenantId: string, reading: SensorReading, threshold: any, severity: string) {
    const alert = {
      // Ids are plain uuids, never createId('<prefix>'): the sensor_alerts table stores id as uuid.
      id: createId(),
      tenantId,
      deviceId: reading.deviceId,
      assetId: reading.assetId,
      alertType: 'ThresholdBreach',
      severity: severity as any,
      reading: reading.value,
      threshold: severity === 'critical' ? threshold.criticalValue : threshold.warningValue,
    };

    await this.alertRepo.save(alert);
    this.logger.warn(`Sensor Alert [${severity}]: Asset ${reading.assetId} reading ${reading.value}`);

    // Publish to EventBus for Work Order creation or Notifications
    await this.eventBus.publish({
      tenantId,
      eventType: 'SensorAlertTriggered',
      sourceSystem: 'IoT',
      payload: { alert, thresholdAction: threshold.action }
    });
  }

  private async updateAssetHealth(tenantId: string, assetId: string) {
    // Get last 24h readings to calculate health
    const from = new Date(Date.now() - 24 * 3600 * 1000);
    const readings = await this.readingRepo.findByAsset(tenantId, assetId, from, new Date());
    const thresholds = await this.thresholdRepo.findByAsset(tenantId, assetId);

    if (readings.length > 0) {
      const score = this.healthCalc.calculate(readings, thresholds);
      await this.healthRepo.save(score);
    }
  }
}
