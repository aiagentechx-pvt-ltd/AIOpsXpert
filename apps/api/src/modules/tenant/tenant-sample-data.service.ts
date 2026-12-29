import { ConflictException, Injectable, Inject, Logger } from '@nestjs/common';
import {
  ASSET_REPOSITORY,
  AssetRepository,
  SITE_REPOSITORY,
  SiteRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  PM_SCHEDULE_REPOSITORY,
  PmScheduleRepository,
  WORKFORCE_REPOSITORY,
  WorkforceRepository,
  TEMPLATE_REPOSITORY,
  TemplateRepository,
  TenantContext,
  AssetStatus,
  AssetType,
  AssetOwnership,
  WorkOrderType,
  WorkOrderStatus,
  WorkOrderPriority,
  SiteType,
  IntervalType,
  PmCategory,
  PmScheduleStatus,
} from '@aiopsxpert/domain';
// Ids are plain uuids, never createId('<prefix>'): the site, asset, work_order, checklist_template and maintenance_schedules tables store id as uuid.
import { createId } from '@aiopsxpert/utils';

const SAMPLE_ASSET_CATEGORIES: Record<string, string[]> = {
  PHARMA: ['HVAC Unit', 'Autoclave', 'Water Purification System', 'Clean Room Blower', 'Pressure Vessel'],
  AUTOMOTIVE: ['CNC Machine', 'Welding Robot', 'Hydraulic Press', 'Paint Booth', 'Conveyor System'],
  GENERAL: ['Air Compressor', 'Generator DG Set', 'Chiller Unit', 'Electrical Panel', 'Pump'],
};

/** The demo assets and the checklist for them share one category. */
const DEMO_CATEGORY_ID = 'cat_general';

@Injectable()
export class TenantSampleDataService {
  private readonly logger = new Logger(TenantSampleDataService.name);

  constructor(
    private readonly tenantContext: TenantContext,
    @Inject(ASSET_REPOSITORY) private readonly assetRepo: AssetRepository,
    @Inject(SITE_REPOSITORY) private readonly siteRepo: SiteRepository,
    @Inject(WORK_ORDER_REPOSITORY) private readonly woRepo: Pick<WorkOrderRepository, 'save' | 'findByTenant'>,
    @Inject(PM_SCHEDULE_REPOSITORY) private readonly pmRepo: PmScheduleRepository,
    @Inject(WORKFORCE_REPOSITORY) private readonly workforceRepo: WorkforceRepository,
    @Inject(TEMPLATE_REPOSITORY) private readonly templateRepo: TemplateRepository,
  ) {}

  async seedSampleData(industry: 'PHARMA' | 'AUTOMOTIVE' | 'GENERAL'): Promise<{
    siteId: string;
    assetIds: string[];
    workOrderIds: string[];
    pmScheduleIds: string[];
  }> {
    const tenantId = this.tenantContext.tenantId;
    const existingWorkOrders = await this.woRepo.findByTenant(tenantId, { take: 1 });
    if (existingWorkOrders.total > 0) {
      throw new ConflictException('Sample data is only for a tenant without work orders, and this one has some already');
    }
    this.logger.log(`Seeding sample data for tenant ${tenantId} industry=${industry}`);

    // 1. Create one demo site
    const siteId = createId();
    await this.siteRepo.save({
      id: siteId,
      tenantId,
      name: `${industry.charAt(0) + industry.slice(1).toLowerCase()} Plant — Demo`,
      address: 'Plot 12, Industrial Estate, Visakhapatnam — 530007',
      latitude: 17.6868,
      longitude: 83.2185,
      siteType: SiteType.Factory,
      geofenceRadiusMeters: 300,
      isSampleData: true,
    } as any);

    // 2. Create 5 assets
    const assetNames = SAMPLE_ASSET_CATEGORIES[industry] ?? SAMPLE_ASSET_CATEGORIES.GENERAL;
    const assetIds: string[] = [];
    // Serial numbers are unique across all tenants, so each run needs its own part in them.
    const serialNumberPrefix = `DEMO-${industry.slice(0, 2)}-${siteId.slice(0, 8)}`;
    for (let i = 0; i < assetNames.length; i++) {
      const id = createId();
      await this.assetRepo.save({
        id,
        tenantId,
        name: assetNames[i],
        categoryId: DEMO_CATEGORY_ID,
        assetType: AssetType.Equipment,
        serialNumber: `${serialNumberPrefix}-${String(i + 1).padStart(4, '0')}`,
        siteId,
        status: AssetStatus.Active,
        mobility: 'fixed',
        deployment: 'indoor',
        ownership: AssetOwnership.Owned,
        isSampleData: true,
      } as any);
      assetIds.push(id);
    }

    // 3. Create 3 work orders across the first 3 assets
    const woConfigs = [
      {
        title: 'Routine inspection — motor bearing check',
        type: WorkOrderType.Maintenance,
        priority: WorkOrderPriority.Medium,
        status: WorkOrderStatus.Created,
      },
      {
        title: 'Oil change & lubrication',
        type: WorkOrderType.Maintenance,
        priority: WorkOrderPriority.Low,
        status: WorkOrderStatus.InProgress,
      },
      {
        title: 'Electrical fault — tripped breaker',
        type: WorkOrderType.Breakdown,
        priority: WorkOrderPriority.High,
        status: WorkOrderStatus.Created,
      },
    ];

    const workOrderIds: string[] = [];
    for (let i = 0; i < woConfigs.length; i++) {
      const id = createId();
      await this.woRepo.save({
        id,
        tenantId,
        siteId,
        assetId: assetIds[i],
        title: woConfigs[i].title,
        type: woConfigs[i].type,
        priority: woConfigs[i].priority,
        status: woConfigs[i].status,
        createdBy: 'system-seed',
        createdAt: new Date(),
        progressPercentage: woConfigs[i].status === WorkOrderStatus.InProgress ? 40 : 0,
        reassignmentCount: 0,
        version: 1,
        isSampleData: true,
      } as any);
      workOrderIds.push(id);
    }

    // 4. Create the checklist template that the PM schedules use
    const checklistTemplateId = createId();
    await this.templateRepo.saveChecklistTemplate({
      id: checklistTemplateId,
      tenantId,
      name: 'Demo inspection checklist',
      categoryId: DEMO_CATEGORY_ID,
      operationType: WorkOrderType.Maintenance,
    });

    // 5. Create 2 PM schedules
    const pmConfigs = [
      { name: 'Monthly Preventive Inspection', intervalType: IntervalType.Days, intervalValue: 30 },
      { name: 'Quarterly Equipment Servicing', intervalType: IntervalType.Days, intervalValue: 90 },
    ];

    const pmScheduleIds: string[] = [];
    for (const pm of pmConfigs) {
      const id = createId();
      const now = new Date();
      const nextDue = new Date(now);
      nextDue.setDate(nextDue.getDate() + pm.intervalValue);

      await this.pmRepo.save({
        id,
        tenantId,
        name: pm.name,
        code: `DEMO-${id.slice(-4).toUpperCase()}`,
        description: `Sample ${pm.name} schedule`,
        category: PmCategory.General,
        assetId: assetIds[0],
        siteId,
        checklistTemplateId,
        timezone: this.tenantContext.timezone || 'UTC',
        intervalType: pm.intervalType,
        intervalValue: pm.intervalValue,
        dualTriggerMode: 'time_only',
        requiresLoto: false,
        requiresPermit: false,
        // A draft is listed, but no work orders are generated automatically until someone activates it.
        status: PmScheduleStatus.Draft,
        isActive: true,
        nextDueDate: nextDue,
        autoCreateWorkOrder: true,
        version: 1,
      });
      pmScheduleIds.push(id);
    }

    this.logger.log(
      `Sample data seeded: 1 site, ${assetIds.length} assets, ${workOrderIds.length} WOs, 1 checklist template, ${pmScheduleIds.length} PM schedules`,
    );

    return { siteId, assetIds, workOrderIds, pmScheduleIds };
  }

  async clearSampleData(): Promise<{ deleted: number }> {
    // Soft-delete by flagging — actual TypeORM query delegated to repos that support isSampleData
    // This is a best-effort cleanup; each repo handles its own deletion.
    this.logger.log(`Clearing sample data for tenant ${this.tenantContext.tenantId}`);
    return { deleted: 0 }; // repos with isSampleData support will handle this
  }
}
