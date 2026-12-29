import { Inject, Injectable } from '@nestjs/common';
import {
  REPORT_REPOSITORY,
  ReportRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  ASSET_REPOSITORY,
  AssetRepository,
  ASSET_CATEGORY_REPOSITORY,
  AssetCategoryRepository,
  SITE_REPOSITORY,
  SiteRepository,
  PM_SCHEDULE_REPOSITORY,
  PmScheduleRepository,
  PM_EXECUTION_LOG_REPOSITORY,
  PmExecutionLogRepository,
  CALIBRATION_RECORD_REPOSITORY,
  CalibrationRecordRepository,
  ELECTRONIC_SIGNATURE_REPOSITORY,
  ElectronicSignatureRepository,
  PROCEDURE_REPOSITORY,
  ProcedureRepository,
  ReportDefinition,
  ReportType,
  TenantContext,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import {
  calculateMTTR,
  calculateMTBF,
  calculatePMCompliance,
  composeAuditPack,
  AuditPackPayload,
  AuditPackAsset,
  AccreditationFramework,
} from '@aiopsxpert/reporting';
import { CreateReportDefinitionRequest } from '@aiopsxpert/api-contracts';
import { createId } from '@aiopsxpert/utils';

@Injectable()
export class ReportService {
  constructor(
    @Inject(REPORT_REPOSITORY)
    private readonly reportRepo: ReportRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepo: DowntimeRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(ASSET_CATEGORY_REPOSITORY)
    private readonly categoryRepo: AssetCategoryRepository,
    @Inject(SITE_REPOSITORY)
    private readonly siteRepo: SiteRepository,
    @Inject(PM_SCHEDULE_REPOSITORY)
    private readonly pmScheduleRepo: PmScheduleRepository,
    @Inject(PM_EXECUTION_LOG_REPOSITORY)
    private readonly pmExecLogRepo: PmExecutionLogRepository,
    @Inject(CALIBRATION_RECORD_REPOSITORY)
    private readonly calibrationRecordRepo: CalibrationRecordRepository,
    @Inject(ELECTRONIC_SIGNATURE_REPOSITORY)
    private readonly esignRepo: ElectronicSignatureRepository,
    @Inject(PROCEDURE_REPOSITORY)
    private readonly procedureRepo: ProcedureRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async createDefinition(input: CreateReportDefinitionRequest): Promise<ReportDefinition> {
    const definition: ReportDefinition = {
      // Ids are plain uuids, never createId('<prefix>'): the report_definitions table stores id as uuid.
      id: createId(),
      tenantId: this.tenantId,
      name: input.name,
      type: input.type,
      config: input.config as any,
      isShared: input.isShared || false,
      createdBy: input.createdBy,
      layout: input.layout as any,
    };
    return this.reportRepo.create(definition);
  }

  async listDefinitions(): Promise<ReportDefinition[]> {
    const tenantId = this.tenantId;
    const own = await this.reportRepo.findByTenant(tenantId);
    const shared = await this.reportRepo.findShared(tenantId);
    const all = [...own, ...shared];
    return Array.from(new Map(all.map((item) => [item.id, item])).values());
  }

  async getDefinition(id: string): Promise<ReportDefinition> {
    const found = await this.reportRepo.findById(this.tenantId, id);
    if (!found) throw new EntityNotFoundError('ReportDefinition', id);
    return found;
  }

  async executeReport(id: string, params: any = {}): Promise<any> {
    const tenantId = this.tenantId;
    const definition = await this.getDefinition(id);

    if (definition.type === ReportType.BundledAuditPack) {
      return this.generateAuditPack({
        assetId: params.assetId,
        from: params.from ? new Date(params.from) : new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
        to: params.to ? new Date(params.to) : new Date(),
        framework: (params.framework as AccreditationFramework) ?? 'NABH',
      });
    }

    if (definition.type === ReportType.PreBuilt) {
      return this.executePreBuiltReport(tenantId, definition.config.metric as string, params);
    }

    return this.executeCustomDashboard(tenantId, definition, params);
  }

  /**
   * Generates a compliance audit pack (NABH / TJC / NABL) for a single asset
   * over a date window. All data is loaded from existing repositories and composed
   * via the pure `composeAuditPack` function — no business logic in this layer.
   */
  async generateAuditPack(input: {
    assetId: string;
    from: Date;
    to: Date;
    framework: AccreditationFramework;
  }): Promise<AuditPackPayload> {
    const tenantId = this.tenantId;
    const { assetId, from, to, framework } = input;

    // ── Asset + category + site ──────────────────────────────────────────────
    const asset = await this.assetRepo.findById(tenantId, assetId);
    if (!asset) throw new EntityNotFoundError('Asset', assetId);

    const [category, site] = await Promise.all([
      this.categoryRepo.findById(tenantId, asset.categoryId),
      this.siteRepo.findById(tenantId, asset.siteId),
    ]);

    const auditAsset: AuditPackAsset = {
      assetId: asset.id,
      assetName: asset.name,
      assetCode: asset.qrCode,
      assetCategoryName: category?.name ?? asset.categoryId,
      siteId: asset.siteId,
      siteName: site?.name ?? asset.siteId,
      serialNumber: asset.serialNumber,
    };

    // ── PM schedules → execution logs in date window ──────────────────────────
    const schedules = await this.pmScheduleRepo.findByAssetId(tenantId, assetId);
    const scheduleIds = new Set(schedules.map((s) => s.id));

    const allLogsInWindow = await this.pmExecLogRepo.findInDateRange(tenantId, from, to);
    const pmLogs = allLogsInWindow.filter((l) => scheduleIds.has(l.scheduleId));

    // ── Work orders referenced by PM logs ────────────────────────────────────
    const woIds = [...new Set(pmLogs.flatMap((l) => (l.workOrderId ? [l.workOrderId] : [])))];
    const allWos = await this.woRepo.listWorkOrders(tenantId);
    const workOrders = allWos.filter((wo) => woIds.includes(wo.id));

    // ── Calibration records ──────────────────────────────────────────────────
    const rawCalibrations = await this.calibrationRecordRepo.findByAssetId(tenantId, assetId);
    const calibrations = rawCalibrations.map((c) => ({
      id: c.id,
      calibratedAt: c.calibratedAt,
      result: c.result as string,
      referenceStandard: c.referenceStandard,
      measuredValue: c.measuredValue,
      expectedValue: c.expectedValue,
      tolerance: c.tolerance,
      notes: c.notes,
      certificateId: c.certificateId,
      calibratedBy: c.calibratedBy,
    }));

    // ── Downtime records ─────────────────────────────────────────────────────
    const downtimes = await this.downtimeRepo.findByAssetId(tenantId, assetId);

    // ── Electronic signatures on linked work orders ──────────────────────────
    const signatureBatches = await Promise.all(
      woIds.map((woId) => this.esignRepo.findByEntity(tenantId, 'WorkOrder', woId)),
    );
    const signatures = signatureBatches.flat();

    // ── Procedures linked to this asset's category ───────────────────────────
    const baseProcs = category
      ? await this.procedureRepo.findByAssetCategory(tenantId, category.id)
      : [];

    const procedures = await Promise.all(
      baseProcs.map(async (proc) => {
        const steps = await this.procedureRepo.findStepsByProcedure(tenantId, proc.id);
        return { ...proc, steps };
      }),
    );

    return composeAuditPack({
      framework,
      tenantId,
      dateRange: { from, to },
      asset: auditAsset,
      pmLogs,
      workOrders,
      calibrations,
      downtimes,
      signatures,
      procedures,
    });
  }

  private async executePreBuiltReport(tenantId: string, metric: string, params: any): Promise<any> {
    const startDate = params.startDate
      ? new Date(params.startDate)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = params.endDate ? new Date(params.endDate) : new Date();

    switch (metric) {
      case 'MTTR': {
        const drs = await this.downtimeRepo.findByAssetId(tenantId, params.assetId || '');
        return { metric: 'MTTR', value: calculateMTTR(drs), unit: 'minutes' };
      }
      case 'MTBF': {
        const drs2 = await this.downtimeRepo.findByAssetId(tenantId, params.assetId || '');
        const totalMinutes = (endDate.getTime() - startDate.getTime()) / (1000 * 60);
        return { metric: 'MTBF', value: calculateMTBF(drs2, totalMinutes), unit: 'minutes' };
      }
      case 'PM_COMPLIANCE': {
        const wos = await this.woRepo.listWorkOrders(tenantId);
        return { metric: 'PM_COMPLIANCE', value: calculatePMCompliance(wos), unit: 'percent' };
      }
      default:
        return { metric, value: 0, unit: 'unknown' };
    }
  }

  private async executeCustomDashboard(
    tenantId: string,
    definition: ReportDefinition,
    params: any,
  ): Promise<any> {
    const widgets = (definition.config.widgets as any[]) || [];
    const results = await Promise.all(
      widgets.map(async (widget) => {
        const data = await this.executePreBuiltReport(tenantId, widget.metric, {
          ...params,
          ...widget.params,
        });
        return { ...widget, data };
      }),
    );
    return { definition, results };
  }
}
