import { Module } from '@nestjs/common';
import { PredictiveModule } from '../predictive/predictive.module';
import { IoTController } from './iot.controller';
import { IotQueryService } from './iot-query.service';
import { DeviceProvisioningService } from './device-provisioning.service';
import { IoTIngestionService } from './iot-ingestion.service';
import { MqttBridgeService } from './mqtt-bridge.service';
import { MqttIngestHandler, ConditionAutomationEngine, HealthScoreCalculator, ThresholdEvaluator } from '@aiopsxpert/iot';
import {
  SENSOR_DEVICE_REPOSITORY,
  SENSOR_READING_REPOSITORY,
  CONDITION_THRESHOLD_REPOSITORY,
  SENSOR_ALERT_REPOSITORY,
  ASSET_HEALTH_REPOSITORY,
} from '@aiopsxpert/domain';
import {
  AppDataSource,
  SensorDeviceEntity,
  SensorReadingEntity,
  AssetHealthScoreEntity,
  ConditionThresholdEntity,
  SensorAlertEntity,
  TypeOrmSensorDeviceRepository,
  TypeOrmSensorReadingRepository,
  TypeOrmAssetHealthRepository,
  TypeOrmConditionThresholdRepository,
  TypeOrmSensorAlertRepository,
} from '@aiopsxpert/database';

@Module({
  imports: [PredictiveModule],
  controllers: [IoTController],
  providers: [
    DeviceProvisioningService,
    IotQueryService,
    IoTIngestionService,
    MqttBridgeService,
    MqttIngestHandler,
    ConditionAutomationEngine,
    HealthScoreCalculator,
    ThresholdEvaluator,
    {
      provide: SENSOR_DEVICE_REPOSITORY,
      useFactory: () => new TypeOrmSensorDeviceRepository(AppDataSource.getRepository(SensorDeviceEntity)),
    },
    {
      provide: SENSOR_READING_REPOSITORY,
      useFactory: () => new TypeOrmSensorReadingRepository(AppDataSource.getRepository(SensorReadingEntity)),
    },
    {
      provide: ASSET_HEALTH_REPOSITORY,
      useFactory: () => new TypeOrmAssetHealthRepository(AppDataSource.getRepository(AssetHealthScoreEntity)),
    },
    {
      provide: CONDITION_THRESHOLD_REPOSITORY,
      useFactory: () => new TypeOrmConditionThresholdRepository(AppDataSource.getRepository(ConditionThresholdEntity)),
    },
    {
      provide: SENSOR_ALERT_REPOSITORY,
      useFactory: () => new TypeOrmSensorAlertRepository(AppDataSource.getRepository(SensorAlertEntity)),
    },
  ],
  exports: [IoTIngestionService],
})
export class IoTModule {}
