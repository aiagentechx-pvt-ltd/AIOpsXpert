import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { AssignmentLogEntity } from './entities/assignment-log.entity';
import { AssetCategoryEntity, AssetEntity, ComponentEntity, DowntimeRecordEntity } from './entities/asset.entity';
import { MedicalEquipmentProfileEntity } from './entities/extension-profile.entity';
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
];

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities,
  // TypeORM require()s these .ts files directly, which throws under Vitest's ESM
  // pipeline. Integration tests run against an already-migrated database (CI runs
  // migration:run first), so the glob is only needed by the TypeORM CLI.
  migrations: process.env.VITEST ? [] : ['libs/database/src/migrations/*.ts'],
  synchronize: false,
  logging: process.env.TYPEORM_LOGGING === 'true'
});
