import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { FieldServiceController } from './field-service.controller';
import { TravelTrackingService } from './travel-tracking.service';
import { DispatchService } from './dispatch.service';
import { GpsEngine } from '@aiopsxpert/gps';
import {
  TRAVEL_LOG_REPOSITORY,
  WORK_ORDER_REPOSITORY,
  SITE_REPOSITORY,
  WORKFORCE_REPOSITORY,
  TASK_REPOSITORY,
  TENANT_CONFIG_REPOSITORY,
  TenantContext,
} from '@aiopsxpert/domain';
import {
  AppDataSource,
  TravelLogEntity,
  WorkOrderEntity,
  WorkOrderAssetEntity,
  WorkOrderHistoryEntity,
  SiteEntity,
  UserEntity,
  PoolEntity,
  WorkerSessionEntity,
  WoTaskEntity,
  WoTaskAssignmentEntity,
  TypeOrmTravelLogRepository,
  TypeOrmSiteRepository,
  TypeOrmWorkOrderRepository,
  TypeOrmWorkforceRepository,
  TypeOrmTaskRepository,
  TypeOrmTenantConfigRepository,
  TenantConfigEntity,
  InspectionEntity,
  InspectionItemEntity,
} from '@aiopsxpert/database';

@Module({
  controllers: [FieldServiceController],
  providers: [
    TravelTrackingService,
    DispatchService,
    GpsEngine,
    {
      provide: TRAVEL_LOG_REPOSITORY,
      useFactory: () => new TypeOrmTravelLogRepository(AppDataSource.getRepository(TravelLogEntity)),
    },
    {
      provide: WORK_ORDER_REPOSITORY,
      useFactory: () => new TypeOrmWorkOrderRepository(
        AppDataSource.getRepository(WorkOrderEntity),
        AppDataSource.getRepository(WorkOrderAssetEntity),
        AppDataSource.getRepository(WorkOrderHistoryEntity),
        AppDataSource.getRepository(InspectionEntity),
        AppDataSource.getRepository(InspectionItemEntity),
      ),
    },
    {
      provide: SITE_REPOSITORY,
      useFactory: () => new TypeOrmSiteRepository(AppDataSource.getRepository(SiteEntity)),
    },
    {
      provide: WORKFORCE_REPOSITORY,
      useFactory: () => new TypeOrmWorkforceRepository(
        AppDataSource.getRepository(UserEntity),
        AppDataSource.getRepository(PoolEntity),
        AppDataSource.getRepository(WorkerSessionEntity),
      ),
    },
    {
      provide: TASK_REPOSITORY,
      useFactory: () => new TypeOrmTaskRepository(
        AppDataSource.getRepository(WoTaskEntity),
        AppDataSource.getRepository(WoTaskAssignmentEntity),
      ),
    },
    {
      provide: TENANT_CONFIG_REPOSITORY,
      useFactory: () => new TypeOrmTenantConfigRepository(AppDataSource.getRepository(TenantConfigEntity)),
    },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
  ],
})
export class FieldServiceModule {}
