import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { AppDataSource } from '@aiopsxpert/database';
import {
  PROCESS_WORKFLOW_DEFINITION_VERSION_REPOSITORY,
  PROCESS_WORKFLOW_INSTANCE_REPOSITORY,
  REGULATED_AUDIT_LEDGER_REPOSITORY,
  EVIDENCE_RECORD_REPOSITORY,
  LINE_CLEARANCE_REPOSITORY,
  TenantContext,
} from '@aiopsxpert/domain';
import {
  WorkflowDefinitionVersionEntity,
  ProcessWorkflowInstanceEntity,
  RegulatedAuditLedgerEntity,
  EvidenceRecordEntity,
  LineClearanceRecordEntity,
  BatchAssetLinkEntity,
  TypeOrmProcessWorkflowDefinitionVersionRepository,
  TypeOrmProcessWorkflowInstanceRepository,
  TypeOrmRegulatedAuditLedgerRepository,
  TypeOrmEvidenceRecordRepository,
  TypeOrmLineClearanceRepository,
} from '@aiopsxpert/database';
import { LineClearanceService } from './line-clearance.service';
import { LineClearanceController } from './line-clearance.controller';

@Module({
  providers: [
    LineClearanceService,
    {
      provide: PROCESS_WORKFLOW_DEFINITION_VERSION_REPOSITORY,
      useFactory: () => new TypeOrmProcessWorkflowDefinitionVersionRepository(AppDataSource.getRepository(WorkflowDefinitionVersionEntity)),
    },
    {
      provide: PROCESS_WORKFLOW_INSTANCE_REPOSITORY,
      useFactory: () => new TypeOrmProcessWorkflowInstanceRepository(AppDataSource.getRepository(ProcessWorkflowInstanceEntity)),
    },
    {
      provide: REGULATED_AUDIT_LEDGER_REPOSITORY,
      useFactory: () => new TypeOrmRegulatedAuditLedgerRepository(AppDataSource.getRepository(RegulatedAuditLedgerEntity)),
    },
    {
      provide: EVIDENCE_RECORD_REPOSITORY,
      useFactory: () => new TypeOrmEvidenceRecordRepository(AppDataSource.getRepository(EvidenceRecordEntity)),
    },
    {
      provide: LINE_CLEARANCE_REPOSITORY,
      useFactory: () => new TypeOrmLineClearanceRepository(AppDataSource.getRepository(LineClearanceRecordEntity)),
    },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
  ],
  controllers: [LineClearanceController],
  exports: [LineClearanceService],
})
export class LineClearanceModule {}
