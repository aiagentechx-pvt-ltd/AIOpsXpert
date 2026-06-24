import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PmController } from './pm.controller';
import { PmService } from './pm.service';
import { MaintenanceScheduleEntity } from '@aiopsxpert/database';
import { PM_SCHEDULE_REPOSITORY } from '@aiopsxpert/domain';
import { TypeOrmPmScheduleRepository } from '@aiopsxpert/database';

@Module({
  imports: [
    TypeOrmModule.forFeature([MaintenanceScheduleEntity])
  ],
  controllers: [PmController],
  providers: [
    PmService,
    {
      provide: PM_SCHEDULE_REPOSITORY,
      useClass: TypeOrmPmScheduleRepository
    }
  ],
  exports: [PmService]
})
export class PreventiveMaintenanceModule {}
