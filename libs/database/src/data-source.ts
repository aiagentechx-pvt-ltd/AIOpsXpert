import 'reflect-metadata';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { AssignmentLogEntity } from './entities/assignment-log.entity';
import { AssetCategoryEntity, AssetEntity, AssetTransferLogEntity, ComponentEntity, DowntimeRecordEntity } from './entities/asset.entity';
import { MachineProfileEntity, MedicalEquipmentProfileEntity, VehicleProfileEntity } from './entities/extension-profile.entity';
import { AuditLogEntity, ElectronicSignatureEntity } from './entities/compliance.entity';
import { EdgeEventEntity } from './entities/edge.entity';
import { ConnectorEntity, DataMappingEntity, EventEntity, IntegrationEntity, IntegrationLogEntity } from './entities/integration.entity';
import {
  ChecklistTemplateEntity,
  TaskTemplateDependencyEntity,
  TaskTemplateEntity,
  WoTaskAssignmentEntity,
  WoTaskEntity
} from './entities/task.entity';
import { InspectionEntity, InspectionItemEntity } from './entities/inspection.entity';
import { PoolEntity, UserEntity, WorkerSessionEntity } from './entities/workforce.entity';
import { WorkOrderAssetEntity, WorkOrderEntity, WorkOrderHistoryEntity } from './entities/work-order.entity';
import { MaintenanceScheduleEntity } from './entities/pm-schedule.entity';
import { PmExecutionLogEntity } from './entities/pm-execution-log.entity';
import { ShutdownWindowEntity } from './entities/shutdown-window.entity';
import { TenantConfigEntity } from './entities/tenant-config.entity';
import { PmCategoryConfigEntity } from './entities/pm-category-config.entity';
import { MeterReadingEntity } from './entities/meter-reading.entity';
import { DesignationEntity } from './entities/designation.entity';
import { SkillEntity } from './entities/skill.entity';
import { UserSkillEntity } from './entities/user-skill.entity';
import { SkillRequirementEntity } from './entities/skill-requirement.entity';
import { AssignmentRuleEntity } from './entities/assignment-rule.entity';
import { WorkRequestEntity } from './entities/work-request.entity';
import { SparePartEntity } from './entities/spare-part.entity';
import { SparePartUsageEntity } from './entities/spare-part-usage.entity';
import { PurchaseOrderEntity } from './entities/purchase-order.entity';
import { ProcedureEntity } from './entities/procedure.entity';
import { ProcedureStepEntity } from './entities/procedure-step.entity';
import { NotificationEntity } from './entities/notification.entity';
import { NotificationPreferenceEntity } from './entities/notification-preference.entity';
import { ReportDefinitionEntity } from './entities/report-definition.entity';
import { ScheduledReportEntity } from './entities/scheduled-report.entity';
import { AutomationRuleEntity } from './entities/automation-rule.entity';
import { ApiKeyEntity } from './entities/api-key.entity';
import { FeatureFlagEntity } from './entities/feature-flag.entity';
import { OeeRecordEntity } from './entities/oee-record.entity';
import { EscalationRuleEntity } from './entities/escalation-rule.entity';
import { DataImportJobEntity } from './entities/data-import-job.entity';
import { OnboardingProgressEntity } from './entities/onboarding-progress.entity';
import { CustomerFeedbackEntity } from './entities/customer-feedback.entity';
import { SiteEntity } from './entities/site.entity';
import { TopologyNodeEntity } from './entities/topology-node.entity';
import { AssetDependencyEntity } from './entities/asset-dependency.entity';
import { BusinessCalendarEntity, HolidayEntity } from './entities/calendar.entity';
import { CurrencyMasterEntity, ExchangeRateEntity } from './entities/financial.entity';
import { InvoiceEntity } from './entities/invoice.entity';
import { InvoiceLineItemEntity } from './entities/invoice-line-item.entity';
import { PaymentEntity } from './entities/payment.entity';
import { TravelLogEntity } from './entities/travel-log.entity';
import { TenantAiCredentialEntity } from './entities/tenant-ai-credential.entity';
import { TenantAiFeatureRoutingEntity } from './entities/tenant-ai-feature-routing.entity';
import { TenantAiUsageLogEntity } from './entities/tenant-ai-usage-log.entity';
import { ProviderMasterEntity } from './entities/provider-master.entity';
import { ModelMasterEntity } from './entities/model-master.entity';
import { WebhookSubscriptionEntity } from './entities/webhook-subscription.entity';
import { AssetDecisionEntity } from './entities/asset-decision.entity';
import { IncidentEntity } from './entities/incident.entity';
import { AiSuggestionEntity, AiSuggestionPolicyEntity } from './entities/ai-suggestion.entity';
import { AssetHealthScoreEntity } from './entities/asset-health-score.entity';
import { AssetNoteEntity } from './entities/asset-note.entity';
import { ProcedureDeviationEntity } from './entities/procedure-deviation.entity';
import { SensorDeviceEntity } from './entities/sensor-device.entity';
import { SensorReadingEntity } from './entities/sensor-reading.entity';
import { ConditionThresholdEntity } from './entities/condition-threshold.entity';
import { SensorAlertEntity } from './entities/sensor-alert.entity';
import { AssetRiskScoreEntity } from './entities/asset-risk-score.entity';
import { AssetBaselineEntity } from './entities/asset-baseline.entity';
import { EhsIncidentReportEntity } from './entities/ehs-incident-report.entity';
import { NearMissReportEntity } from './entities/near-miss-report.entity';
import { JobSafetyAnalysisEntity } from './entities/job-safety-analysis.entity';
import { SafetyChecklistEntity } from './entities/safety-checklist.entity';
import { BatchEntity } from './entities/batch.entity';
import { MaterialCategoryEntity, MaterialMasterEntity, MaterialUomEntity, MaterialVariantEntity } from './entities/material.entity';
import { StockLotEntity, StockMovementEntity, WarehouseLocationEntity } from './entities/warehouse.entity';
import { WoTypePolicyEntity } from './entities/wo-type-policy.entity';
import { BreakdownReasonEntity } from './entities/breakdown-reason.entity';
import { BreakdownSlaTargetEntity } from './entities/breakdown-sla-target.entity';
import { TenantDekEntity } from './entities/tenant-dek.entity';
import { TenantPayoutAccountEntity } from './entities/tenant-payout-account.entity';
import { VendorBankAccountEntity } from './entities/vendor-bank-account.entity';
import { VendorPayoutEntity } from './entities/vendor-payout.entity';
import { PricingPlanEntity, SubscriptionEntity } from './entities/pricing.entity';
import { ContractCreditEventEntity, ServiceContractEntity, VendorEntity } from './entities/contract.entity';
import { PartsIndentEntity } from './entities/parts-indent.entity';
import { CalibrationScheduleEntity } from './entities/calibration-schedule.entity';
import { CalibrationRecordEntity } from './entities/calibration-record.entity';
import { CalibrationCertificateEntity } from './entities/calibration-certificate.entity';
import { ProductionRunEntity } from './entities/production-run.entity';
import { DriftEventEntity } from './entities/drift-event.entity';
import { AssetBaselineV2Entity } from './entities/asset-baseline-v2.entity';
import { AssetOperatingStateV2Entity } from './entities/asset-operating-state-v2.entity';
import { DetectorConfigV2Entity } from './entities/detector-config-v2.entity';
import { AuditJobRunEntity } from './entities/audit-job-run.entity';
import { ConflictResolutionLogEntity } from './entities/conflict-resolution-log.entity';
import { ManualEmbeddingEntity } from './entities/manual-embedding.entity';
import { MigrationSnapshotEntity } from './entities/migration-snapshot.entity';
import { WorkflowDefinitionEntity } from './entities/workflow-definition.entity';
import { WorkflowDefinitionVersionEntity } from './entities/workflow-definition-version.entity';
import { ProcessWorkflowInstanceEntity } from './entities/process-workflow-instance.entity';
import { RegulatedAuditLedgerEntity } from './entities/regulated-audit-ledger.entity';
import { EvidenceRecordEntity } from './entities/evidence-record.entity';
import { LineClearanceRecordEntity } from './entities/line-clearance-record.entity';
import { BatchAssetLinkEntity } from './entities/batch-asset-link.entity';

export const entities = [
  AssetCategoryEntity,
  AssetEntity,
  ComponentEntity,
  WorkOrderEntity,
  WorkOrderAssetEntity,
  WorkOrderHistoryEntity,
  ChecklistTemplateEntity,
  TaskTemplateEntity,
  TaskTemplateDependencyEntity,
  WoTaskEntity,
  WoTaskAssignmentEntity,
  UserEntity,
  PoolEntity,
  WorkerSessionEntity,
  AssignmentLogEntity,
  AuditLogEntity,
  ElectronicSignatureEntity,
  IntegrationEntity,
  IntegrationLogEntity,
  DataMappingEntity,
  ConnectorEntity,
  EventEntity,
  EdgeEventEntity,
  InspectionEntity,
  InspectionItemEntity,
  MaintenanceScheduleEntity,
  PmExecutionLogEntity,
  ShutdownWindowEntity,
  TenantConfigEntity,
  PmCategoryConfigEntity,
  MeterReadingEntity,
  DesignationEntity,
  SkillEntity,
  UserSkillEntity,
  SkillRequirementEntity,
  AssignmentRuleEntity,
  WorkRequestEntity,
  SparePartEntity,
  SparePartUsageEntity,
  PurchaseOrderEntity,
  ProcedureEntity,
  ProcedureStepEntity,
  NotificationEntity,
  NotificationPreferenceEntity,
  ReportDefinitionEntity,
  ScheduledReportEntity,
  AutomationRuleEntity,
  ApiKeyEntity,
  FeatureFlagEntity,
  OeeRecordEntity,
  EscalationRuleEntity,
  DataImportJobEntity,
  OnboardingProgressEntity,
  CustomerFeedbackEntity,
  SiteEntity,
  TopologyNodeEntity,
  AssetDependencyEntity,
  BusinessCalendarEntity,
  HolidayEntity,
  CurrencyMasterEntity,
  ExchangeRateEntity,
  InvoiceEntity,
  InvoiceLineItemEntity,
  PaymentEntity,
  TravelLogEntity,
  TenantAiCredentialEntity,
  TenantAiFeatureRoutingEntity,
  TenantAiUsageLogEntity,
  ProviderMasterEntity,
  ModelMasterEntity,
  WebhookSubscriptionEntity,
  AssetDecisionEntity,
  MedicalEquipmentProfileEntity,
  IncidentEntity,
  AiSuggestionEntity,
  AiSuggestionPolicyEntity,
  AssetHealthScoreEntity,
  AssetNoteEntity,
  ProcedureDeviationEntity,
  SensorDeviceEntity,
  SensorReadingEntity,
  ConditionThresholdEntity,
  SensorAlertEntity,
  AssetRiskScoreEntity,
  AssetBaselineEntity,
  DowntimeRecordEntity,
  EhsIncidentReportEntity,
  NearMissReportEntity,
  JobSafetyAnalysisEntity,
  SafetyChecklistEntity,
  BatchEntity,
  MaterialCategoryEntity,
  MaterialMasterEntity,
  MaterialVariantEntity,
  MaterialUomEntity,
  WarehouseLocationEntity,
  StockLotEntity,
  StockMovementEntity,
  WoTypePolicyEntity,
  BreakdownReasonEntity,
  BreakdownSlaTargetEntity,
  TenantDekEntity,
  TenantPayoutAccountEntity,
  VendorBankAccountEntity,
  VendorPayoutEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  VendorEntity,
  ServiceContractEntity,
  PartsIndentEntity,
  CalibrationScheduleEntity,
  CalibrationRecordEntity,
  CalibrationCertificateEntity,
  ProductionRunEntity,
  AssetTransferLogEntity,
  MachineProfileEntity,
  VehicleProfileEntity,
  DriftEventEntity,
  AssetBaselineV2Entity,
  AssetOperatingStateV2Entity,
  DetectorConfigV2Entity,
  AuditJobRunEntity,
  ConflictResolutionLogEntity,
  ManualEmbeddingEntity,
  MigrationSnapshotEntity,
  ContractCreditEventEntity,
  WorkflowDefinitionEntity,
  WorkflowDefinitionVersionEntity,
  ProcessWorkflowInstanceEntity,
  RegulatedAuditLedgerEntity,
  EvidenceRecordEntity,
  LineClearanceRecordEntity,
  BatchAssetLinkEntity,
];

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities,
  // TypeORM require()s these .ts files directly, which throws under Vitest's ESM
  // pipeline. Integration tests run against an already-migrated database (CI runs
  // migration:run first), so the glob is only needed by the TypeORM CLI.
  // Resolved from __dirname, NOT a repo-relative path, and matching .js as well
  // as .ts. The old glob was `libs/database/src/migrations/*.ts`, which is
  // wrong twice over in a container: it is relative to the process CWD, and it
  // names TypeScript files that the image does not contain — the build emits
  // `dist/apps/api/libs/database/src/migrations/*.js` and strips every .ts.
  //
  // TypeORM treats "no migrations matched" as SUCCESS, so this failed silently:
  // the production aiopsxpert database has 0 tables and no `migrations` table
  // at all, while nothing ever logged an error. Verified by listing the built
  // image: 39 compiled migrations present, 0 .ts files.
  //
  // __dirname works in both contexts without branching — it is
  // `libs/database/src` when the CLI runs from source and
  // `dist/apps/api/libs/database/src` inside the image.
  migrations: process.env.VITEST ? [] : [join(__dirname, 'migrations', '*.{ts,js}')],
  // Apply pending migrations on connect. Without this the schema is only ever
  // created by someone remembering to run the CLI by hand, which is precisely
  // why the production database is empty. Set DB_RUN_MIGRATIONS=false to opt
  // out (mirrors APP_DB_RUN_MIGRATIONS on aiagentechx-iam).
  migrationsRun: process.env.DB_RUN_MIGRATIONS !== 'false',
  synchronize: false,
  logging: process.env.TYPEORM_LOGGING === 'true'
});
