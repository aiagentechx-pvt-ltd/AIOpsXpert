import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { AuditController } from './audit.controller';
import { AuditPersistenceService } from './audit-persistence.service';
import { AppAuditService } from './app-audit.service';
import { AuditQueryService } from './audit-query.service';
import { AUDIT_LOG_REPOSITORY, ELECTRONIC_SIGNATURE_REPOSITORY, TenantContext } from '@aiopsxpert/domain';
import { AuditEngine } from '@aiopsxpert/audit';
import {
  AppDataSource,
  AuditLogEntity,
  ElectronicSignatureEntity,
  TypeOrmAuditLogRepository,
  TypeOrmElectronicSignatureRepository,
} from '@aiopsxpert/database';

@Module({
  controllers: [AuditController],
  providers: [
    AuditPersistenceService,
    AppAuditService,
    AuditQueryService,
    { provide: AuditEngine, useValue: new AuditEngine() },
    {
      provide: AUDIT_LOG_REPOSITORY,
      useFactory: () => new TypeOrmAuditLogRepository(AppDataSource.getRepository(AuditLogEntity)),
    },
    {
      provide: ELECTRONIC_SIGNATURE_REPOSITORY,
      useFactory: () => new TypeOrmElectronicSignatureRepository(AppDataSource.getRepository(ElectronicSignatureEntity)),
    },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
  ],
  exports: [AppAuditService],
})
export class AuditModule {}
