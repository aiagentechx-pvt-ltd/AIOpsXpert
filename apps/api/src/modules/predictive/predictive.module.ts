import { Module } from '@nestjs/common';
import { PredictiveController } from './predictive.controller';
import { TrendAnalysisService } from './trend-analysis.service';
import { AnomalyAnalysisService } from './anomaly-analysis.service';
import { AnomalyPipelineService } from './anomaly-pipeline.service';
import { PredictiveCronService } from './predictive-cron.service';
import { RootCauseClassifierService } from './root-cause-classifier.service';
import { ProcedureRecommendationService } from './procedure-recommendation.service';
import { TrendDetector, RuleBasedPredictor, DataSufficiencyChecker } from '@aiopsxpert/predictive';
import {
  ASSET_BASELINE_V2_REPOSITORY,
  ASSET_OPERATING_STATE_V2_REPOSITORY,
  ASSET_REPOSITORY,
  DETECTOR_CONFIG_V2_REPOSITORY,
  DRIFT_EVENT_REPOSITORY,
  PREDICTIVE_RISK_REPOSITORY,
  PROCEDURE_REPOSITORY,
  SENSOR_READING_REPOSITORY,
  TENANT_CONFIG_REPOSITORY,
} from '@aiopsxpert/domain';
import {
  AppDataSource,
  AssetBaselineV2Entity,
  AssetEntity,
  AssetOperatingStateV2Entity,
  AssetRiskScoreEntity,
  DetectorConfigV2Entity,
  DriftEventEntity,
  DistributedLockService,
  ProcedureEntity,
  ProcedureStepEntity,
  SensorReadingEntity,
  TenantConfigEntity,
  TypeOrmAssetBaselineV2Repository,
  TypeOrmAssetOperatingStateV2Repository,
  TypeOrmAssetRepository,
  TypeOrmAssetRiskRepository,
  TypeOrmDetectorConfigV2Repository,
  TypeOrmDriftEventRepository,
  TypeOrmProcedureRepository,
  TypeOrmSensorReadingRepository,
  TypeOrmTenantConfigRepository,
} from '@aiopsxpert/database';
import { SchedulerModule } from '../../scheduler/scheduler.module';

@Module({
  imports: [SchedulerModule],
  controllers: [PredictiveController],
  providers: [
    TrendAnalysisService,
    AnomalyAnalysisService,
    AnomalyPipelineService,
    PredictiveCronService,
    RootCauseClassifierService,
    ProcedureRecommendationService,
    TrendDetector,
    RuleBasedPredictor,
    DataSufficiencyChecker,
    {
      provide: SENSOR_READING_REPOSITORY,
      useFactory: () => new TypeOrmSensorReadingRepository(AppDataSource.getRepository(SensorReadingEntity)),
    },
    {
      provide: ASSET_REPOSITORY,
      useFactory: () => new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity)),
    },
    {
      provide: PREDICTIVE_RISK_REPOSITORY,
      useFactory: () => new TypeOrmAssetRiskRepository(AppDataSource.getRepository(AssetRiskScoreEntity)),
    },
    {
      provide: TENANT_CONFIG_REPOSITORY,
      useFactory: () => new TypeOrmTenantConfigRepository(AppDataSource.getRepository(TenantConfigEntity)),
    },
    {
      provide: ASSET_BASELINE_V2_REPOSITORY,
      useFactory: () => new TypeOrmAssetBaselineV2Repository(AppDataSource.getRepository(AssetBaselineV2Entity)),
    },
    {
      provide: ASSET_OPERATING_STATE_V2_REPOSITORY,
      useFactory: () => new TypeOrmAssetOperatingStateV2Repository(AppDataSource.getRepository(AssetOperatingStateV2Entity)),
    },
    {
      provide: DETECTOR_CONFIG_V2_REPOSITORY,
      useFactory: () => new TypeOrmDetectorConfigV2Repository(AppDataSource.getRepository(DetectorConfigV2Entity)),
    },
    {
      provide: DRIFT_EVENT_REPOSITORY,
      useFactory: () => new TypeOrmDriftEventRepository(AppDataSource.getRepository(DriftEventEntity)),
    },
    {
      provide: PROCEDURE_REPOSITORY,
      useFactory: () => new TypeOrmProcedureRepository(
        AppDataSource.getRepository(ProcedureEntity),
        AppDataSource.getRepository(ProcedureStepEntity),
      ),
    },
    {
      provide: DistributedLockService,
      useValue: new DistributedLockService(AppDataSource),
    },
  ],
  exports: [
    TrendAnalysisService,
    AnomalyAnalysisService,
    AnomalyPipelineService,
    RootCauseClassifierService,
    ProcedureRecommendationService,
    PREDICTIVE_RISK_REPOSITORY,
    SENSOR_READING_REPOSITORY,
  ],
})
export class PredictiveModule {}
