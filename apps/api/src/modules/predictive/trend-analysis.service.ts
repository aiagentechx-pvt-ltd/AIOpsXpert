import { Injectable, Inject, Logger } from '@nestjs/common';
import { 
  SENSOR_READING_REPOSITORY,
  SensorReadingRepository,
  TrendAnalysis,
  AssetRiskScore,
  ASSET_REPOSITORY,
  AssetRepository
} from '@aiopsxpert/domain';
import { TrendDetector, RuleBasedPredictor, DataSufficiencyChecker } from '@aiopsxpert/predictive';

@Injectable()
export class TrendAnalysisService {
  private readonly logger = new Logger(TrendAnalysisService.name);
  constructor(
    @Inject(SENSOR_READING_REPOSITORY)
    private readonly readingRepo: SensorReadingRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    private readonly detector: TrendDetector,
    private readonly predictor: RuleBasedPredictor,
    private readonly checker: DataSufficiencyChecker
  ) {}

  async analyzeAsset(tenantId: string, assetId: string): Promise<{ trend: TrendAnalysis | null, risk: AssetRiskScore | null }> {
    // Get last 7 days of readings for trend analysis
    const to = new Date();
    const from = new Date(to.getTime() - 7 * 24 * 3600 * 1000);
    
    // We'll analyze 'vibration' as a primary indicator for this example
    const readings = await this.readingRepo.findByAsset(tenantId, assetId, from, to);
    const vibrationReadings = readings.filter(r => r.readingType === 'vibration');

    const readiness = this.checker.check(vibrationReadings);
    if (!readiness.isReady) {
      this.logger.debug(`Asset ${assetId} not ready for trend analysis (points: ${readiness.dataPointsCount})`);
      return { trend: null, risk: null };
    }

    const trend = this.detector.analyze(vibrationReadings);
    if (!trend) return { trend: null, risk: null };

    // In a real system, we'd fetch actual asset criticality from the asset record
    const criticality = {
      productionImpact: 4,
      safetyImpact: 3,
      redundancyFactor: 2,
      repairCost: 5000,
      downtimeCostPerHour: 1000
    };

    const risk = this.predictor.predict(trend, criticality);

    return { trend, risk };
  }
}
