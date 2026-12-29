import { MiddlewareConsumer, Module, NestModule, Scope, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { REQUEST } from '@nestjs/core';
import { DashboardController } from './modules/dashboard/dashboard.controller';
import { DashboardService } from './modules/dashboard/dashboard.service';
import { WorkOrderController } from './modules/work-order/work-order.controller';
import { WorkOrderService } from './modules/work-order/work-order.service';
import { WorkOrderEventListenerService } from './modules/work-order/work-order-event-listener.service';
import { WoSummaryController } from './modules/work-order/wo-summary.controller';
import { WoSummaryService } from './modules/work-order/wo-summary.service';
import { CalibrationController } from './modules/calibration/calibration.controller';
import { CalibrationService } from './modules/calibration/calibration.service';
import { CalibrationCronService } from './modules/calibration/calibration-cron.service';
import {
  AppDataSource,
  AssetCategoryEntity,
  AssetEntity,
  VehicleProfileEntity,
  MachineProfileEntity,
  MedicalEquipmentProfileEntity,
  SiteEntity,
  TopologyNodeEntity,
  AssetDependencyEntity,
  AssetCategoryRepositoryImpl,
  TypeOrmWorkOrderRepository,
  TypeOrmAssetRepository,
  TypeOrmProfileRepository,
  TypeOrmSiteRepository,
  TypeOrmTopologyNodeRepository,
  TypeOrmAssetDependencyRepository,
  TypeOrmTransferLogRepository,
  TypeOrmDowntimeRepository,
  TypeOrmAssetDecisionRepository,
  AssetDecisionEntity,
  TypeOrmCalendarRepository,
  TypeOrmFinancialRepository,
  TypeOrmProcurementRepository,
  TypeOrmTemplateRepository,
  TypeOrmWorkforceRepository,
  TypeOrmTaskRepository,
  TypeOrmDesignationRepository,
  TypeOrmSkillRepository,
  WorkOrderEntity,
  WorkOrderAssetEntity,
  WorkOrderHistoryEntity,
  InspectionEntity,
  InspectionItemEntity,
  AssetTransferLogEntity,
  DowntimeRecordEntity,
  BusinessCalendarEntity,
  HolidayEntity,
  CurrencyMasterEntity,
  ExchangeRateEntity,
  VendorEntity,
  ServiceContractEntity,
  ChecklistTemplateEntity,
  TaskTemplateEntity,
  UserEntity,
  PoolEntity,
  WorkerSessionEntity,
  WoTaskEntity,
  WoTaskAssignmentEntity,
  DesignationEntity,
  SkillEntity,
  UserSkillEntity,
  SkillRequirementEntity,
  WorkRequestEntity,
  SparePartEntity,
  SparePartUsageEntity,
  PurchaseOrderEntity,
  ProcedureEntity,
  ProcedureStepEntity,
  ProcedureDeviationEntity,
  NotificationEntity,
  NotificationPreferenceEntity,
  ReportDefinitionEntity,
  ScheduledReportEntity,
  AutomationRuleEntity,
  ApiKeyEntity,
  ConflictResolutionLogEntity,
  TypeOrmConflictResolutionLogRepository,
  FeatureFlagEntity,
  OeeRecordEntity,
  EscalationRuleEntity,
  DataImportJobEntity,
  TypeOrmWorkRequestRepository,
  TypeOrmSparePartRepository,
  TypeOrmSparePartUsageRepository,
  TypeOrmPartsIndentRepository,
  PartsIndentEntity,
  TypeOrmPurchaseOrderRepository,
  TypeOrmProcedureRepository,
  TypeOrmNotificationRepository,
  TypeOrmReportRepository,
  TypeOrmAutomationRuleRepository,
  TypeOrmApiKeyRepository,
  TypeOrmFeatureFlagRepository,
  TypeOrmOeeRepository,
  TypeOrmEscalationRuleRepository,
  IncidentEntity,
  TypeOrmIncidentRepository,
  AiSuggestionEntity,
  AiSuggestionPolicyEntity,
  TypeOrmAiSuggestionRepository,
  TypeOrmAiSuggestionPolicyRepository,
  AssetHealthScoreEntity,
  TypeOrmAssetHealthRepository,
  AssetNoteEntity,
  TypeOrmAssetNoteRepository,
  TypeOrmDataImportRepository,
  MaintenanceScheduleEntity,
  TypeOrmPmScheduleRepository,
  AssignmentRuleEntity,
  TypeOrmAssignmentRuleRepository,
  PmExecutionLogEntity,
  ShutdownWindowEntity,
  TenantConfigEntity,
  PmCategoryConfigEntity,
  TypeOrmPmExecutionLogRepository,
  TypeOrmShutdownWindowRepository,
  TypeOrmTenantConfigRepository,
  TypeOrmPmCategoryConfigRepository,
  DistributedLockService,
  TypeOrmUnitOfWork,
  InvoiceEntity,
  InvoiceLineItemEntity,
  TypeOrmInvoiceRepository,
  PaymentEntity,
  TypeOrmPaymentRepository,
  WoTypePolicyEntity,
  TypeOrmWoTypePolicyRepository,
  BreakdownReasonEntity,
  TypeOrmBreakdownReasonRepository,
  BreakdownSlaTargetEntity,
  TypeOrmBreakdownSlaTargetRepository,
  TypeOrmBreakdownAnalyticsRepository,
  CalibrationScheduleEntity,
  CalibrationRecordEntity,
  CalibrationCertificateEntity,
  TypeOrmCalibrationScheduleRepository,
  TypeOrmCalibrationRecordRepository,
  TypeOrmCalibrationCertificateRepository,
  TypeOrmTravelLogRepository,
  TravelLogEntity,
  AuditLogEntity,
  ElectronicSignatureEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  TypeOrmAuditLogRepository,
  TypeOrmElectronicSignatureRepository,
  TypeOrmPricingPlanRepository,
  TypeOrmSubscriptionRepository,
  ProductionRunEntity,
  TypeOrmProductionRunRepository,
  OnboardingProgressEntity,
  TypeOrmOnboardingProgressRepository,
  MeterReadingEntity,
  TypeOrmMeterReadingRepository,
} from '@aiopsxpert/database';
import {
  ASSET_CATEGORY_REPOSITORY,
  WORK_ORDER_REPOSITORY,
  ASSET_REPOSITORY,
  PROFILE_REPOSITORY,
  SITE_REPOSITORY,
  TOPOLOGY_NODE_REPOSITORY,
  ASSET_DEPENDENCY_REPOSITORY,
  TRANSFER_LOG_REPOSITORY,
  DOWNTIME_REPOSITORY,
  ASSET_DECISION_REPOSITORY,
  CALENDAR_REPOSITORY,
  FINANCIAL_REPOSITORY,
  PROCUREMENT_REPOSITORY,
  TEMPLATE_REPOSITORY,
  WORKFORCE_REPOSITORY,
  TASK_REPOSITORY,
  DESIGNATION_REPOSITORY,
  SKILL_REPOSITORY,
  WORK_REQUEST_REPOSITORY,
  SPARE_PART_REPOSITORY,
  SPARE_PART_USAGE_REPOSITORY,
  PARTS_INDENT_REPOSITORY,
  PURCHASE_ORDER_REPOSITORY,
  PROCEDURE_REPOSITORY,
  NOTIFICATION_REPOSITORY,
  REPORT_REPOSITORY,
  AUTOMATION_RULE_REPOSITORY,
  API_KEY_REPOSITORY,
  CONFLICT_RESOLUTION_LOG_REPOSITORY,
  FEATURE_FLAG_REPOSITORY,
  OEE_REPOSITORY,
  ESCALATION_RULE_REPOSITORY,
  INCIDENT_REPOSITORY,
  AI_SUGGESTION_REPOSITORY,
  AI_SUGGESTION_POLICY_REPOSITORY,
  ASSET_HEALTH_SCORE_REPOSITORY,
  ASSET_NOTE_REPOSITORY,
  DATA_IMPORT_REPOSITORY,
  PM_SCHEDULE_REPOSITORY,
  ASSIGNMENT_RULE_REPOSITORY,
  PM_EXECUTION_LOG_REPOSITORY,
  SHUTDOWN_WINDOW_REPOSITORY,
  TENANT_CONFIG_REPOSITORY,
  PM_CATEGORY_CONFIG_REPOSITORY,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CALIBRATION_RECORD_REPOSITORY,
  CALIBRATION_CERTIFICATE_REPOSITORY,
  WORKFLOW_ENGINE,
  ASSIGNMENT_ENGINE,
  AUDIT_ENGINE,
  EVENT_BUS,
  PM_SCHEDULE_ENGINE,
  AUTOMATION_ENGINE,
  INVENTORY_SERVICE,
  STORAGE_PROVIDER,
  SparePartRepository,
  SparePartUsageRepository,
  UNIT_OF_WORK,
  INVOICE_REPOSITORY,
  PAYMENT_REPOSITORY,
  WO_TYPE_POLICY_REPOSITORY,
  BREAKDOWN_REASON_REPOSITORY,
  BREAKDOWN_SLA_TARGET_REPOSITORY,
  BREAKDOWN_ANALYTICS_REPOSITORY,
  TRAVEL_LOG_REPOSITORY,
  AUDIT_LOG_REPOSITORY,
  ELECTRONIC_SIGNATURE_REPOSITORY,
  PRICING_PLAN_REPOSITORY,
  SUBSCRIPTION_REPOSITORY,
  PRODUCTION_RUN_REPOSITORY,
  TenantContext,
  PlanEnforcementEngine,
  ONBOARDING_PROGRESS_REPOSITORY,
  METER_READING_REPOSITORY,
} from '@aiopsxpert/domain';
import { RazorpayGateway, StripeGateway } from '@aiopsxpert/integration';
import { CalendarController } from './modules/masters/calendar.controller';
import { CalendarService } from './modules/masters/calendar.service';
import { FinancialController } from './modules/masters/financial.controller';
import { FinancialService } from './modules/masters/financial.service';
import { ProcurementController } from './modules/masters/procurement.controller';
import { ProcurementService } from './modules/masters/procurement.service';
import { TemplateController } from './modules/masters/template.controller';
import { TemplateService } from './modules/masters/template.service';
import { AssetCategoryController } from './modules/masters/asset-category.controller';
import { AssetCategoryService } from './modules/masters/asset-category.service';
import { VendorIntelligenceService } from './modules/masters/vendor-intelligence.service';
import { AssetController } from './modules/masters/asset.controller';
import { AssetService } from './modules/masters/asset.service';
import { AssetContractService } from './modules/masters/asset-contract.service';
import { AssetDependencyService } from './modules/masters/asset-dependency.service';
import { SiteController } from './modules/masters/site.controller';
import { SiteService } from './modules/masters/site.service';
import { WorkforceController } from './modules/workforce/workforce.controller';
import { WorkforceService } from './modules/workforce/workforce.service';
import { WorkflowEngine, AutomationEngine, EscalationEngine, AssetTransferEngine } from '@aiopsxpert/workflow';
import { AssignmentEngine } from '@aiopsxpert/assignment';
import { AuditEngine } from '@aiopsxpert/audit';
import { InventoryService } from '@aiopsxpert/inventory';
import { systemClock } from '@aiopsxpert/utils';
import type { EventBus } from '@aiopsxpert/domain';
import { IotAutomationSubscriber } from './modules/iot/iot-automation.subscriber';
import { NotificationSubscriber, MetaWhatsAppProvider, FirebasePushProvider } from '@aiopsxpert/notification';
import { WorkRequestController } from './modules/work-requests/work-request.controller';
import { WorkRequestService } from './modules/work-requests/work-request.service';
import { InventoryController } from './modules/inventory/inventory.controller';
import { InventoryService as LocalInventoryService } from './modules/inventory/inventory.service';
import { ProcedureController } from './modules/procedures/procedure.controller';
import { ProcedureService, PROCEDURE_DEVIATION_REPO } from './modules/procedures/procedure.service';
import { NotificationController } from './modules/notifications/notification.controller';
import { WhatsAppWebhookController } from './modules/notifications/whatsapp-webhook.controller';
import { NotificationService } from './modules/notifications/notification.service';
import { ReportController } from './modules/reports/report.controller';
import { ReportService } from './modules/reports/report.service';
import { AutomationController } from './modules/automations/automation.controller';
import { AutomationService } from './modules/automations/automation.service';
import { AutomationEventHandlerService } from './modules/automations/automation-event-handler.service';
import { PublicApiController } from './modules/public-api/public-api.controller';
import { OeeController } from './modules/oee/oee.controller';
import { OeeService } from './modules/oee/oee.service';
import { OeeCronService } from './modules/oee/oee-cron.service';
import { SettingsController } from './modules/settings/settings.controller';
import { SettingsService } from './modules/settings/settings.service';
import {
  BreakdownReasonPickerController,
  BreakdownReasonSettingsController,
} from './modules/breakdown-reason/breakdown-reason.controller';
import { BreakdownReasonService } from './modules/breakdown-reason/breakdown-reason.service';
import { BreakdownSlaController } from './modules/breakdown-sla/breakdown-sla.controller';
import { BreakdownSlaService } from './modules/breakdown-sla/breakdown-sla.service';
import { BreakdownControlCenterController } from './modules/breakdown-control-center/breakdown-control-center.controller';
import { BreakdownControlCenterService, SERVER_CLOCK } from './modules/breakdown-control-center/breakdown-control-center.service';
import { PmController } from './modules/preventive-maintenance/pm.controller';
import { PmService } from './modules/preventive-maintenance/pm.service';
import {
  PmScheduleEngine,
  RecurrenceEngine,
  PmGenerationOrchestrator,
  PmLifecycleEngine,
  PmNumberingEngine,
  PmRecoveryEngine,
} from '@aiopsxpert/preventive-maintenance';
import { ScheduleModule } from '@nestjs/schedule';
import { PmCronService } from './modules/preventive-maintenance/pm-cron.service';
import { TenantMiddleware, IAM_TOKEN_VERIFIER } from './middleware/tenant.middleware';
import { createIamVerifierFromEnv } from '@aiopsxpert/auth';
import { EventBusModule } from './common/event-bus.module';

import { AdminController } from './modules/admin/admin.controller';
import { AdminService } from './modules/admin/admin.service';
import { EscalationController } from './modules/escalation/escalation.controller';
import { EscalationAlertsController } from './modules/escalation/escalation-alerts.controller';
import { EscalationService } from './modules/escalation/escalation.service';
import { EscalationCronService } from './modules/escalation/escalation-cron.service';
import { IncidentController } from './modules/incidents/incident.controller';
import { IncidentService } from './modules/incidents/incident.service';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AssignmentNotificationListener } from './modules/notifications/assignment-notification.listener';
import { WorkforceProvisioningService } from './modules/workforce/workforce-provisioning.service';
import { WorkforceProvisioningInterceptor } from './modules/workforce/workforce-provisioning.interceptor';
import { TenantGuard, PermissionGuard } from './common/guards/auth.guard';
import { TenantController } from './modules/tenant/tenant.controller';
import { TenantOnboardingService } from './modules/tenant/tenant-onboarding.service';
import { TenantSampleDataService } from './modules/tenant/tenant-sample-data.service';
import { TenantOnboardingProgressService } from './modules/tenant/tenant-onboarding-progress.service';
import { WorkforceMasterController } from './modules/masters/workforce-master.controller';
import { BillingController } from './modules/billing/billing.controller';
import { BillingService } from './modules/billing/billing.service';
import { UploadController } from './modules/uploads/upload.controller';
import { PresignedUrlController } from './modules/uploads/presigned-url.controller';
import { ConflictResolveController } from './modules/work-order/conflict-resolve.controller';
import { createStorageProvider } from '@aiopsxpert/storage';
import { HealthModule } from './modules/health/health.module';
import { InvoiceController } from './modules/invoices/invoices.controller';
import { InvoiceService } from './modules/invoices/invoices.service';
import { PaymentsController } from './modules/payments/payments.controller';
import { PaymentsService } from './modules/payments/payments.service';
import { StructuredLogger } from './common/logger/structured-logger.service';
import { FieldServiceModule } from './modules/field-service/field-service.module';
import { GpsValidationGuard } from './modules/field-service/gps-validation.guard';
import { GpsEngine } from '@aiopsxpert/gps';
import { AuditModule } from './modules/audit/audit.module';
import { AppAuditService } from './modules/audit/app-audit.service';
import { PricingModule } from './modules/pricing/pricing.module';
import { PlanEnforcementGuard } from './modules/pricing/plan-enforcement.guard';
import { ThrottlerModule } from '@nestjs/throttler';
import { TenantThrottlerGuard } from './common/guards/rate-limit.guard';
import { IoTModule } from './modules/iot/iot.module';
import { PredictiveModule } from './modules/predictive/predictive.module';
import { MigrationModule } from './modules/migration/migration.module';
import { MetricsModule } from './common/metrics/metrics.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { ExchangeRateSyncService } from './cron/exchange-rate-sync.service';
import { ConnectorReliabilityService } from './modules/integration/connector-reliability.service';
import { AiModule } from './modules/ai/ai.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { IdempotencyMiddleware } from './common/idempotency/idempotency.middleware';
import { FeatureFlagGuard } from './common/guards/feature-flag.guard';
import { AiSuggestionService } from './modules/ai-suggestions/ai-suggestion.service';
import { AiSuggestionController } from './modules/ai-suggestions/ai-suggestion.controller';
import { AssetHealthService } from './modules/asset-health/asset-health.service';
import { AssetHealthCalculator } from './modules/asset-health/asset-health.calculator';
import { AssetHealthCronService } from './modules/asset-health/asset-health-cron.service';
import { AssetHealthController } from './modules/asset-health/asset-health.controller';
import { AssetNoteService } from './modules/operational-memory/asset-note.service';
import { AssetNoteController } from './modules/operational-memory/asset-note.controller';
import { AssetIdentificationService } from './modules/assets/asset-identification.service';
import { AssetIdentificationController } from './modules/assets/asset-identification.controller';
import { EhsModule } from './modules/ehs/ehs.module';
import { PayoutsModule } from './modules/payouts/payouts.module';
import { VendorBankAccountsModule } from './modules/vendor-bank-accounts/vendor-bank-accounts.module';
import { LineClearanceModule } from './modules/line-clearance/line-clearance.module';
import { ContractCreditService } from './modules/contracts/contract-credit.service';
import { ContractCreditController } from './modules/contracts/contract-credit.controller';
import {
  TypeOrmContractCreditEventRepository,
  ContractCreditEventEntity,
  TypeOrmMaterialCategoryRepository,
  TypeOrmMaterialMasterRepository,
  TypeOrmMaterialVariantRepository,
  TypeOrmMaterialUomRepository,
  TypeOrmWarehouseLocationRepository,
  TypeOrmStockLotRepository,
  TypeOrmStockMovementRepository,
  MaterialCategoryEntity,
  MaterialMasterEntity,
  MaterialVariantEntity,
  MaterialUomEntity,
  WarehouseLocationEntity,
  StockLotEntity,
  StockMovementEntity,
} from '@aiopsxpert/database';
import {
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  MATERIAL_CATEGORY_REPOSITORY,
  MATERIAL_MASTER_REPOSITORY,
  MATERIAL_VARIANT_REPOSITORY,
  MATERIAL_UOM_REPOSITORY,
  WAREHOUSE_LOCATION_REPOSITORY,
  STOCK_LOT_REPOSITORY,
  STOCK_MOVEMENT_REPOSITORY,
} from '@aiopsxpert/domain';
import { WarehouseController } from './modules/warehouse/warehouse.controller';
import { WarehouseService } from './modules/warehouse/warehouse.service';

@Module({
  imports: [
    EventBusModule,
    ScheduleModule.forRoot(),
    HealthModule,
    FieldServiceModule,
    AuditModule,
    PricingModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 500,
      },
    ]),
    IoTModule,
    PredictiveModule,
    MigrationModule,
    AiModule,
    MetricsModule,
    SchedulerModule,
    WebhooksModule,
    EhsModule,
    LineClearanceModule,
    PayoutsModule,
    VendorBankAccountsModule,
  ],
  controllers: [
    DashboardController,
    WorkOrderController,
    WoSummaryController,
    AssetController,
    SiteController,
    CalendarController,
    FinancialController,
    ProcurementController,
    TemplateController,
    AssetCategoryController,
    WorkforceController,
    WorkRequestController,
    InventoryController,
    ProcedureController,
    NotificationController,
    WhatsAppWebhookController,
    ReportController,
    AutomationController,
    PublicApiController,
    OeeController,
    SettingsController,
    BreakdownReasonPickerController,
    BreakdownReasonSettingsController,
    BreakdownSlaController,
    BreakdownControlCenterController,
    PmController,
    AdminController,
    EscalationController,
    EscalationAlertsController,
    IncidentController,
    AiSuggestionController,
    AssetHealthController,
    AssetNoteController,
    AssetIdentificationController,
    BillingController,
    TenantController,
    WorkforceMasterController,
    UploadController,
    PresignedUrlController,
    ConflictResolveController,
    InvoiceController,
    PaymentsController,
    CalibrationController,
    ContractCreditController,
    WarehouseController,
  ],
  providers: [
    {
      provide: IAM_TOKEN_VERIFIER,
      useFactory: () => createIamVerifierFromEnv(),
    },
    TenantMiddleware,
    IdempotencyMiddleware,
    {
      provide: APP_GUARD,
      useClass: TenantGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
    {
      provide: APP_GUARD,
      useClass: TenantThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: FeatureFlagGuard,
    },
    DashboardService,
    WorkOrderService,
    WorkOrderEventListenerService,
    AssignmentNotificationListener,
    WorkforceProvisioningService,
    {
      // Links authenticated IAM users to MMS workforce records (keyed by IAM user id).
      provide: APP_INTERCEPTOR,
      useClass: WorkforceProvisioningInterceptor,
    },
    WoSummaryService,
    CalibrationService,
    CalibrationCronService,
    // ... other services
    TenantOnboardingService,
    TenantSampleDataService,
    TenantOnboardingProgressService,
    AssetService,
    AssetContractService,
    AssetDependencyService,
    SiteService,
    CalendarService,
    FinancialService,
    ProcurementService,
    TemplateService,
    AssetCategoryService,
    WorkforceService,
    WorkRequestService,
    LocalInventoryService,
    VendorIntelligenceService,
    ProcedureService,
    NotificationService,
    ReportService,
    AutomationService,
    AutomationEventHandlerService,
    OeeService,
    OeeCronService,
    SettingsService,
    BreakdownReasonService,
    BreakdownSlaService,
    BreakdownControlCenterService,
    PmService,
    PmCronService,
    AdminService,
    EscalationService,
    EscalationCronService,
    IncidentService,
    AiSuggestionService,
    AssetHealthService,
    AssetHealthCalculator,
    AssetHealthCronService,
    AssetNoteService,
    AssetIdentificationService,
    ExchangeRateSyncService,
    BillingService,
    InvoiceService,
    StructuredLogger,
    GpsValidationGuard,
    PlanEnforcementGuard,
    {
      provide: PaymentsService,
      useFactory: (paymentRepo, invoiceRepo, tenantContext, logger) => {
        const service = new PaymentsService(paymentRepo, invoiceRepo, tenantContext, logger);
        service.setGateways([
          new RazorpayGateway(process.env.RAZORPAY_KEY || 'test', process.env.RAZORPAY_SECRET || 'test'),
          new StripeGateway(process.env.STRIPE_SECRET_KEY || 'test'),
        ]);
        return service;
      },
      inject: [PAYMENT_REPOSITORY, INVOICE_REPOSITORY, TenantContext, StructuredLogger],
    },
    {
      provide: ASSET_CATEGORY_REPOSITORY,
      useFactory: () => new AssetCategoryRepositoryImpl(AppDataSource.getRepository(AssetCategoryEntity)),
    },
    {
      provide: WORK_ORDER_REPOSITORY,
      useFactory: () =>
        new TypeOrmWorkOrderRepository(
          AppDataSource.getRepository(WorkOrderEntity),
          AppDataSource.getRepository(WorkOrderAssetEntity),
          AppDataSource.getRepository(WorkOrderHistoryEntity),
          AppDataSource.getRepository(InspectionEntity),
          AppDataSource.getRepository(InspectionItemEntity),
        ),
    },
    {
      provide: ASSET_REPOSITORY,
      useFactory: () => new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity)),
    },
    {
      provide: PROFILE_REPOSITORY,
      useFactory: () =>
        new TypeOrmProfileRepository(
          AppDataSource.getRepository(VehicleProfileEntity),
          AppDataSource.getRepository(MachineProfileEntity),
          AppDataSource.getRepository(MedicalEquipmentProfileEntity),
        ),
    },
    {
      provide: SITE_REPOSITORY,
      useFactory: () => new TypeOrmSiteRepository(AppDataSource.getRepository(SiteEntity)),
    },
    {
      provide: TOPOLOGY_NODE_REPOSITORY,
      useFactory: () => new TypeOrmTopologyNodeRepository(AppDataSource.getRepository(TopologyNodeEntity)),
    },
    {
      provide: ASSET_DEPENDENCY_REPOSITORY,
      useFactory: () => new TypeOrmAssetDependencyRepository(AppDataSource.getRepository(AssetDependencyEntity)),
    },
    {
      provide: TRANSFER_LOG_REPOSITORY,
      useFactory: () => new TypeOrmTransferLogRepository(AppDataSource.getRepository(AssetTransferLogEntity)),
    },
    {
      provide: DOWNTIME_REPOSITORY,
      useFactory: () => new TypeOrmDowntimeRepository(AppDataSource.getRepository(DowntimeRecordEntity)),
    },
    {
      provide: ASSET_DECISION_REPOSITORY,
      useFactory: () => new TypeOrmAssetDecisionRepository(AppDataSource.getRepository(AssetDecisionEntity)),
    },
    {
      provide: CALENDAR_REPOSITORY,
      useFactory: () =>
        new TypeOrmCalendarRepository(
          AppDataSource.getRepository(BusinessCalendarEntity),
          AppDataSource.getRepository(HolidayEntity),
        ),
    },
    {
      provide: FINANCIAL_REPOSITORY,
      useFactory: () =>
        new TypeOrmFinancialRepository(
          AppDataSource.getRepository(CurrencyMasterEntity),
          AppDataSource.getRepository(ExchangeRateEntity),
        ),
    },
    {
      provide: PROCUREMENT_REPOSITORY,
      useFactory: () =>
        new TypeOrmProcurementRepository(
          AppDataSource.getRepository(VendorEntity),
          AppDataSource.getRepository(ServiceContractEntity),
        ),
    },
    {
      provide: TEMPLATE_REPOSITORY,
      useFactory: () =>
        new TypeOrmTemplateRepository(
          AppDataSource.getRepository(ChecklistTemplateEntity),
          AppDataSource.getRepository(TaskTemplateEntity),
        ),
    },
    {
      provide: WORKFORCE_REPOSITORY,
      useFactory: () =>
        new TypeOrmWorkforceRepository(
          AppDataSource.getRepository(UserEntity),
          AppDataSource.getRepository(PoolEntity),
          AppDataSource.getRepository(WorkerSessionEntity),
        ),
    },
    {
      provide: TASK_REPOSITORY,
      useFactory: () =>
        new TypeOrmTaskRepository(AppDataSource.getRepository(WoTaskEntity), AppDataSource.getRepository(WoTaskAssignmentEntity)),
    },
    {
      provide: DESIGNATION_REPOSITORY,
      useFactory: () => new TypeOrmDesignationRepository(AppDataSource.getRepository(DesignationEntity)),
    },
    {
      provide: SKILL_REPOSITORY,
      useFactory: () =>
        new TypeOrmSkillRepository(
          AppDataSource.getRepository(SkillEntity),
          AppDataSource.getRepository(UserSkillEntity),
          AppDataSource.getRepository(SkillRequirementEntity),
        ),
    },
    {
      provide: WORK_REQUEST_REPOSITORY,
      useFactory: () => new TypeOrmWorkRequestRepository(AppDataSource.getRepository(WorkRequestEntity)),
    },
    {
      provide: SPARE_PART_REPOSITORY,
      useFactory: () => new TypeOrmSparePartRepository(AppDataSource.getRepository(SparePartEntity)),
    },
    {
      provide: SPARE_PART_USAGE_REPOSITORY,
      useFactory: () => new TypeOrmSparePartUsageRepository(AppDataSource.getRepository(SparePartUsageEntity)),
    },
    {
      provide: PARTS_INDENT_REPOSITORY,
      useFactory: () => new TypeOrmPartsIndentRepository(AppDataSource.getRepository(PartsIndentEntity)),
    },
    {
      provide: PURCHASE_ORDER_REPOSITORY,
      useFactory: () => new TypeOrmPurchaseOrderRepository(AppDataSource.getRepository(PurchaseOrderEntity)),
    },
    {
      provide: PROCEDURE_REPOSITORY,
      useFactory: () =>
        new TypeOrmProcedureRepository(
          AppDataSource.getRepository(ProcedureEntity),
          AppDataSource.getRepository(ProcedureStepEntity),
        ),
    },
    {
      provide: PROCEDURE_DEVIATION_REPO,
      useFactory: () => AppDataSource.getRepository(ProcedureDeviationEntity),
    },
    {
      provide: NOTIFICATION_REPOSITORY,
      useFactory: () =>
        new TypeOrmNotificationRepository(
          AppDataSource.getRepository(NotificationEntity),
          AppDataSource.getRepository(NotificationPreferenceEntity),
        ),
    },
    {
      provide: REPORT_REPOSITORY,
      useFactory: () =>
        new TypeOrmReportRepository(
          AppDataSource.getRepository(ReportDefinitionEntity),
          AppDataSource.getRepository(ScheduledReportEntity),
        ),
    },
    {
      provide: AUTOMATION_RULE_REPOSITORY,
      useFactory: () => new TypeOrmAutomationRuleRepository(AppDataSource.getRepository(AutomationRuleEntity)),
    },
    {
      provide: API_KEY_REPOSITORY,
      useFactory: () => new TypeOrmApiKeyRepository(AppDataSource.getRepository(ApiKeyEntity)),
    },
    {
      provide: CONFLICT_RESOLUTION_LOG_REPOSITORY,
      useFactory: () => new TypeOrmConflictResolutionLogRepository(AppDataSource.getRepository(ConflictResolutionLogEntity)),
    },
    {
      provide: FEATURE_FLAG_REPOSITORY,
      useFactory: () => new TypeOrmFeatureFlagRepository(AppDataSource.getRepository(FeatureFlagEntity)),
    },
    {
      provide: OEE_REPOSITORY,
      useFactory: () => new TypeOrmOeeRepository(AppDataSource.getRepository(OeeRecordEntity)),
    },
    {
      provide: ESCALATION_RULE_REPOSITORY,
      useFactory: () => new TypeOrmEscalationRuleRepository(AppDataSource.getRepository(EscalationRuleEntity)),
    },
    {
      provide: INCIDENT_REPOSITORY,
      useFactory: () => new TypeOrmIncidentRepository(AppDataSource.getRepository(IncidentEntity)),
    },
    {
      provide: AI_SUGGESTION_REPOSITORY,
      useFactory: () => new TypeOrmAiSuggestionRepository(AppDataSource.getRepository(AiSuggestionEntity)),
    },
    {
      provide: AI_SUGGESTION_POLICY_REPOSITORY,
      useFactory: () => new TypeOrmAiSuggestionPolicyRepository(AppDataSource.getRepository(AiSuggestionPolicyEntity)),
    },
    {
      provide: ASSET_HEALTH_SCORE_REPOSITORY,
      useFactory: () => new TypeOrmAssetHealthRepository(AppDataSource.getRepository(AssetHealthScoreEntity)),
    },
    {
      provide: ASSET_NOTE_REPOSITORY,
      useFactory: () => new TypeOrmAssetNoteRepository(AppDataSource.getRepository(AssetNoteEntity)),
    },
    {
      provide: DATA_IMPORT_REPOSITORY,
      useFactory: () => new TypeOrmDataImportRepository(AppDataSource.getRepository(DataImportJobEntity)),
    },
    {
      provide: PM_SCHEDULE_REPOSITORY,
      useFactory: () => new TypeOrmPmScheduleRepository(AppDataSource.getRepository(MaintenanceScheduleEntity)),
    },
    {
      provide: PM_EXECUTION_LOG_REPOSITORY,
      useFactory: () => new TypeOrmPmExecutionLogRepository(AppDataSource.getRepository(PmExecutionLogEntity)),
    },
    {
      provide: SHUTDOWN_WINDOW_REPOSITORY,
      useFactory: () => new TypeOrmShutdownWindowRepository(AppDataSource.getRepository(ShutdownWindowEntity)),
    },
    {
      provide: TENANT_CONFIG_REPOSITORY,
      useFactory: () => new TypeOrmTenantConfigRepository(AppDataSource.getRepository(TenantConfigEntity)),
    },
    {
      provide: PM_CATEGORY_CONFIG_REPOSITORY,
      useFactory: () => new TypeOrmPmCategoryConfigRepository(AppDataSource.getRepository(PmCategoryConfigEntity)),
    },
    {
      provide: METER_READING_REPOSITORY,
      useFactory: () => new TypeOrmMeterReadingRepository(AppDataSource.getRepository(MeterReadingEntity)),
    },
    {
      provide: UNIT_OF_WORK,
      useFactory: () => new TypeOrmUnitOfWork(AppDataSource),
    },
    {
      provide: ASSIGNMENT_RULE_REPOSITORY,
      useFactory: () => new TypeOrmAssignmentRuleRepository(AppDataSource.getRepository(AssignmentRuleEntity)),
    },
    {
      provide: INVOICE_REPOSITORY,
      useFactory: () =>
        new TypeOrmInvoiceRepository(
          AppDataSource.getRepository(InvoiceEntity),
          AppDataSource.getRepository(InvoiceLineItemEntity),
        ),
    },
    {
      provide: PAYMENT_REPOSITORY,
      useFactory: () => new TypeOrmPaymentRepository(AppDataSource.getRepository(PaymentEntity)),
    },
    {
      provide: WO_TYPE_POLICY_REPOSITORY,
      useFactory: () => new TypeOrmWoTypePolicyRepository(AppDataSource.getRepository(WoTypePolicyEntity)),
    },
    {
      provide: BREAKDOWN_REASON_REPOSITORY,
      useFactory: () => new TypeOrmBreakdownReasonRepository(AppDataSource.getRepository(BreakdownReasonEntity)),
    },
    {
      provide: BREAKDOWN_SLA_TARGET_REPOSITORY,
      useFactory: () => new TypeOrmBreakdownSlaTargetRepository(AppDataSource.getRepository(BreakdownSlaTargetEntity)),
    },
    {
      provide: BREAKDOWN_ANALYTICS_REPOSITORY,
      useFactory: () => new TypeOrmBreakdownAnalyticsRepository(AppDataSource.getRepository(WorkOrderEntity)),
    },
    {
      // useValue injects the function itself. Nest would call a useFactory once and inject that one time for good.
      provide: SERVER_CLOCK,
      useValue: systemClock,
    },
    {
      provide: CALIBRATION_SCHEDULE_REPOSITORY,
      useFactory: () => new TypeOrmCalibrationScheduleRepository(AppDataSource.getRepository(CalibrationScheduleEntity)),
    },
    {
      provide: CALIBRATION_RECORD_REPOSITORY,
      useFactory: () => new TypeOrmCalibrationRecordRepository(AppDataSource.getRepository(CalibrationRecordEntity)),
    },
    {
      provide: CALIBRATION_CERTIFICATE_REPOSITORY,
      useFactory: () => new TypeOrmCalibrationCertificateRepository(AppDataSource.getRepository(CalibrationCertificateEntity)),
    },
    {
      provide: TRAVEL_LOG_REPOSITORY,
      useFactory: () => new TypeOrmTravelLogRepository(AppDataSource.getRepository(TravelLogEntity)),
    },
    {
      provide: AUDIT_LOG_REPOSITORY,
      useFactory: () => new TypeOrmAuditLogRepository(AppDataSource.getRepository(AuditLogEntity)),
    },
    {
      provide: ELECTRONIC_SIGNATURE_REPOSITORY,
      useFactory: () => new TypeOrmElectronicSignatureRepository(AppDataSource.getRepository(ElectronicSignatureEntity)),
    },
    {
      provide: PRICING_PLAN_REPOSITORY,
      useFactory: () => new TypeOrmPricingPlanRepository(AppDataSource.getRepository(PricingPlanEntity)),
    },
    {
      provide: SUBSCRIPTION_REPOSITORY,
      useFactory: () => new TypeOrmSubscriptionRepository(AppDataSource.getRepository(SubscriptionEntity)),
    },
    {
      provide: PRODUCTION_RUN_REPOSITORY,
      useFactory: () => new TypeOrmProductionRunRepository(AppDataSource.getRepository(ProductionRunEntity)),
    },
    {
      provide: PM_SCHEDULE_ENGINE,
      useFactory: (recurrence: RecurrenceEngine) => new PmScheduleEngine(recurrence),
      inject: [RecurrenceEngine],
    },
    RecurrenceEngine,
    PmLifecycleEngine,
    PmNumberingEngine,
    PmRecoveryEngine,
    PlanEnforcementEngine,
    GpsEngine,
    AuditEngine,
    EscalationEngine,
    AssetTransferEngine,
    {
      provide: PmGenerationOrchestrator,
      useFactory: (
        engine: PmScheduleEngine,
        pmRepo: TypeOrmPmScheduleRepository,
        logRepo: TypeOrmPmExecutionLogRepository,
        woRepo: TypeOrmWorkOrderRepository,
        tenantRepo: TypeOrmTenantConfigRepository,
        partRepo: SparePartRepository,
        recoveryEngine: PmRecoveryEngine,
        recurrenceEngine: RecurrenceEngine,
        unitOfWork: TypeOrmUnitOfWork,
        eventBus: EventBus,
      ) =>
        new PmGenerationOrchestrator(
          engine,
          pmRepo,
          logRepo,
          woRepo,
          tenantRepo,
          partRepo,
          recoveryEngine,
          recurrenceEngine,
          unitOfWork,
          eventBus,
        ),
      inject: [
        PM_SCHEDULE_ENGINE,
        PM_SCHEDULE_REPOSITORY,
        PM_EXECUTION_LOG_REPOSITORY,
        WORK_ORDER_REPOSITORY,
        TENANT_CONFIG_REPOSITORY,
        SPARE_PART_REPOSITORY,
        PmRecoveryEngine,
        RecurrenceEngine,
        UNIT_OF_WORK,
        EVENT_BUS,
      ],
    },
    DistributedLockService,
    {
      provide: DataSource,
      useValue: AppDataSource,
    },
    {
      provide: WORKFLOW_ENGINE,
      useClass: WorkflowEngine,
    },
    { provide: WorkflowEngine, useExisting: WORKFLOW_ENGINE },
    {
      provide: ASSIGNMENT_ENGINE,
      useClass: AssignmentEngine,
    },
    {
      provide: AUDIT_ENGINE,
      useClass: AppAuditService,
    },
    {
      provide: AUTOMATION_ENGINE,
      useClass: AutomationEngine,
    },
    { provide: AutomationEngine, useExisting: AUTOMATION_ENGINE },
    {
      provide: INVENTORY_SERVICE,
      useFactory: (partRepo: SparePartRepository, usageRepo: SparePartUsageRepository) =>
        new InventoryService(partRepo, usageRepo),
      inject: [SPARE_PART_REPOSITORY, SPARE_PART_USAGE_REPOSITORY],
    },
    // EVENT_BUS is provided globally by EventBusModule.
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (req: any) => req.tenantContext,
      inject: [REQUEST],
    },
    {
      provide: STORAGE_PROVIDER,
      useFactory: () =>
        createStorageProvider({
          provider: (process.env.STORAGE_PROVIDER as any) || 'local',
          s3: {
            region: process.env.DO_SPACES_REGION || 'blr1',
            credentials: {
              accessKeyId: process.env.DO_SPACES_KEY || '',
              secretAccessKey: process.env.DO_SPACES_SECRET || '',
            },
            endpoint: process.env.DO_SPACES_ENDPOINT,
            bucket: process.env.DO_SPACES_BUCKET || 'mms-uploads',
            forcePathStyle: false,
          },
          local: {
            basePath: './uploads',
            baseUrl: process.env.API_BASE_URL || 'http://localhost:3333',
          },
        }),
    },
    {
      provide: NotificationSubscriber,
      useFactory: (eventBus: EventBus) => {
        const whatsapp = new MetaWhatsAppProvider(process.env.WHATSAPP_API_KEY || '', process.env.WHATSAPP_PHONE_ID || '');
        const firebase = new FirebasePushProvider(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
        return new NotificationSubscriber(eventBus as any, whatsapp, firebase);
      },
      inject: [EVENT_BUS],
    },
    IotAutomationSubscriber,
    ConnectorReliabilityService,
    {
      provide: ONBOARDING_PROGRESS_REPOSITORY,
      useFactory: () => new TypeOrmOnboardingProgressRepository(AppDataSource.getRepository(OnboardingProgressEntity)),
    },
    ContractCreditService,
    {
      provide: CONTRACT_CREDIT_EVENT_REPOSITORY,
      useFactory: () => new TypeOrmContractCreditEventRepository(AppDataSource.getRepository(ContractCreditEventEntity)),
    },
    WarehouseService,
    {
      provide: MATERIAL_CATEGORY_REPOSITORY,
      useFactory: () => new TypeOrmMaterialCategoryRepository(AppDataSource.getRepository(MaterialCategoryEntity)),
    },
    {
      provide: MATERIAL_MASTER_REPOSITORY,
      useFactory: () => new TypeOrmMaterialMasterRepository(AppDataSource.getRepository(MaterialMasterEntity)),
    },
    {
      provide: MATERIAL_VARIANT_REPOSITORY,
      useFactory: () => new TypeOrmMaterialVariantRepository(AppDataSource.getRepository(MaterialVariantEntity)),
    },
    {
      provide: MATERIAL_UOM_REPOSITORY,
      useFactory: () => new TypeOrmMaterialUomRepository(AppDataSource.getRepository(MaterialUomEntity)),
    },
    {
      provide: WAREHOUSE_LOCATION_REPOSITORY,
      useFactory: () => new TypeOrmWarehouseLocationRepository(AppDataSource.getRepository(WarehouseLocationEntity)),
    },
    {
      provide: STOCK_LOT_REPOSITORY,
      useFactory: () => new TypeOrmStockLotRepository(AppDataSource.getRepository(StockLotEntity)),
    },
    {
      provide: STOCK_MOVEMENT_REPOSITORY,
      useFactory: () => new TypeOrmStockMovementRepository(AppDataSource.getRepository(StockMovementEntity)),
    },
  ],
})
export class AppModule implements NestModule, OnModuleInit {
  constructor(private readonly notificationSubscriber: NotificationSubscriber) {}

  onModuleInit() {
    this.notificationSubscriber.init();
  }

  configure(consumer: MiddlewareConsumer) {
    // Express 5 wildcards need a name; the braces make it optional, so '/' matches too.
    consumer.apply(TenantMiddleware).forRoutes('{*splat}');
    // Idempotency runs AFTER tenant middleware so we can scope the cache key by
    // tenantId. Applies to all write methods; the middleware itself skips GET/HEAD.
    consumer.apply(IdempotencyMiddleware).forRoutes('{*splat}');
  }
}
