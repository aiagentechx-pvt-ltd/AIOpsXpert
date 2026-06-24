import { Module } from '@nestjs/common';
import { MigrationController } from './migration.controller';
import { MigrationService } from './migration.service';
import {
  AppDataSource,
  MigrationSnapshotEntity,
  AssetEntity,
  WorkOrderEntity,
  WorkOrderAssetEntity,
  WorkOrderHistoryEntity,
  InspectionEntity,
  InspectionItemEntity,
  TypeOrmAssetRepository,
  TypeOrmWorkOrderRepository,
  TypeOrmMigrationSnapshotRepository,
} from '@aiopsxpert/database';
import {
  ASSET_REPOSITORY,
  WORK_ORDER_REPOSITORY,
  MIGRATION_SNAPSHOT_REPOSITORY,
} from '@aiopsxpert/domain';
import { MigrationEngine } from '@aiopsxpert/migration';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [MigrationController],
  providers: [
    MigrationService,
    MigrationEngine,
    {
      provide: ASSET_REPOSITORY,
      useFactory: () => new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity)),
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
      provide: MIGRATION_SNAPSHOT_REPOSITORY,
      useFactory: () => new TypeOrmMigrationSnapshotRepository(AppDataSource.getRepository(MigrationSnapshotEntity)),
    },
  ],
  exports: [MigrationService],
})
export class MigrationModule {}
