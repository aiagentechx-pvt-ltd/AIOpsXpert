import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { AppDataSource } from '@aiopsxpert/database';
import {
  EHS_INCIDENT_REPORT_REPOSITORY,
  JOB_SAFETY_ANALYSIS_REPOSITORY,
  NEAR_MISS_REPORT_REPOSITORY,
  SAFETY_CHECKLIST_REPOSITORY,
  TenantContext,
} from '@aiopsxpert/domain';
import {
  EhsIncidentReportEntity,
  JobSafetyAnalysisEntity,
  NearMissReportEntity,
  SafetyChecklistEntity,
  TypeOrmEhsIncidentReportRepository,
  TypeOrmJobSafetyAnalysisRepository,
  TypeOrmNearMissReportRepository,
  TypeOrmSafetyChecklistRepository,
} from '@aiopsxpert/database';
import { EhsService } from './ehs.service';
import { EhsController } from './ehs.controller';

@Module({
  providers: [
    EhsService,
    { provide: EHS_INCIDENT_REPORT_REPOSITORY, useFactory: () => new TypeOrmEhsIncidentReportRepository(AppDataSource.getRepository(EhsIncidentReportEntity)) },
    { provide: NEAR_MISS_REPORT_REPOSITORY, useFactory: () => new TypeOrmNearMissReportRepository(AppDataSource.getRepository(NearMissReportEntity)) },
    { provide: JOB_SAFETY_ANALYSIS_REPOSITORY, useFactory: () => new TypeOrmJobSafetyAnalysisRepository(AppDataSource.getRepository(JobSafetyAnalysisEntity)) },
    { provide: SAFETY_CHECKLIST_REPOSITORY, useFactory: () => new TypeOrmSafetyChecklistRepository(AppDataSource.getRepository(SafetyChecklistEntity)) },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
  ],
  controllers: [EhsController],
  exports: [EhsService],
})
export class EhsModule {}
