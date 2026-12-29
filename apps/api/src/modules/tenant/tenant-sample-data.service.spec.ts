import { describe, expect, it } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { validate as isUuid } from 'uuid';
import {
  Asset,
  AssetRepository,
  ChecklistTemplate,
  MaintenanceSchedule,
  PmCategory,
  PmScheduleRepository,
  Site,
  SiteRepository,
  TemplateRepository,
  TenantContext,
  WorkOrder,
  WorkOrderType,
  WorkforceRepository,
} from '@aiopsxpert/domain';
import { TenantSampleDataService } from './tenant-sample-data.service';

// One site, five assets, three work orders and two PM schedules.
const SEEDED_ROW_COUNT = 1 + 5 + 3 + 2;

/** Stands in for a repository: seeding only calls `save`, except on the work orders. */
class RecordingRepository<Row extends { id: string }> {
  readonly saved: Row[] = [];

  get savedIds(): string[] {
    return this.saved.map((row) => row.id);
  }

  async save(row: Row): Promise<Row> {
    this.saved.push(row);
    return row;
  }
}

class RecordingWorkOrderRepository extends RecordingRepository<WorkOrder> {
  /** What the tenant has before the seeding. */
  readonly existing: Pick<WorkOrder, 'tenantId'>[] = [];

  async findByTenant(tenantId: string): Promise<{ items: WorkOrder[]; total: number }> {
    return { items: [], total: this.existing.filter((workOrder) => workOrder.tenantId === tenantId).length };
  }
}

function setUp({ tenantId = 'tenant-a', timezone }: { tenantId?: string; timezone?: string } = {}) {
  const siteRepo = new RecordingRepository<Site>();
  const assetRepo = new RecordingRepository<Asset>();
  const workOrderRepo = new RecordingWorkOrderRepository();
  const pmScheduleRepo = new RecordingRepository<MaintenanceSchedule>();
  const checklistRepo = new RecordingRepository<ChecklistTemplate>();
  const templateRepo: Partial<TemplateRepository> = { saveChecklistTemplate: (template) => checklistRepo.save(template) };
  // Partial<> keeps `save` type-checked; the methods left out, and the whole workforce repository, are never called by seeding.
  const service = new TenantSampleDataService(
    TenantContext.create({ tenantId, timezone }),
    assetRepo as Partial<AssetRepository> as AssetRepository,
    siteRepo as Partial<SiteRepository> as SiteRepository,
    workOrderRepo,
    pmScheduleRepo as Partial<PmScheduleRepository> as PmScheduleRepository,
    {} as WorkforceRepository,
    templateRepo as TemplateRepository,
  );
  return { service, siteRepo, assetRepo, workOrderRepo, pmScheduleRepo, checklistRepo };
}

describe('TenantSampleDataService', () => {
  it.each(['PHARMA', 'AUTOMOTIVE', 'GENERAL'] as const)(
    '#142 TC1 seeded sample rows get uuid ids for the %s industry',
    async (industry) => {
      const { service, siteRepo, assetRepo, workOrderRepo, pmScheduleRepo } = setUp();

      const seeded = await service.seedSampleData(industry);

      expect(siteRepo.savedIds).toEqual([seeded.siteId]);
      expect(assetRepo.savedIds).toEqual(seeded.assetIds);
      expect(workOrderRepo.savedIds).toEqual(seeded.workOrderIds);
      expect(pmScheduleRepo.savedIds).toEqual(seeded.pmScheduleIds);

      const ids = [seeded.siteId, ...seeded.assetIds, ...seeded.workOrderIds, ...seeded.pmScheduleIds];
      expect(ids).toHaveLength(SEEDED_ROW_COUNT);
      expect(ids.filter((id) => !isUuid(id))).toEqual([]);
    },
  );

  it.each(['PHARMA', 'AUTOMOTIVE', 'GENERAL'] as const)(
    '#184 TC1 every demo schedule has a category, a time zone and a checklist of the same tenant: %s',
    async (industry) => {
      const { service, pmScheduleRepo, checklistRepo } = setUp({ timezone: 'Asia/Kolkata' });

      await service.seedSampleData(industry);

      const [checklist] = checklistRepo.saved;
      expect(checklistRepo.saved).toEqual([
        expect.objectContaining({
          tenantId: 'tenant-a',
          name: expect.stringMatching(/demo/i),
          categoryId: 'cat_general',
          operationType: WorkOrderType.Maintenance,
        }),
      ]);
      expect(isUuid(checklist.id)).toBe(true);

      const expected = { category: PmCategory.General, timezone: 'Asia/Kolkata', checklistTemplateId: checklist.id };
      expect(pmScheduleRepo.saved).toEqual([expect.objectContaining(expected), expect.objectContaining(expected)]);
    },
  );

  it.each([
    { given: 'no time zone', timezone: undefined },
    { given: 'an empty time zone', timezone: '' },
  ])('#184 TC2 demo schedules use UTC when the tenant context has $given', async ({ timezone }) => {
    const { service, pmScheduleRepo } = setUp({ timezone });

    await service.seedSampleData('GENERAL');

    expect(pmScheduleRepo.saved.map((schedule) => schedule.timezone)).toEqual(['UTC', 'UTC']);
  });

  it.each([
    { runs: 'two runs by one tenant', secondTenantId: 'tenant-a' },
    { runs: 'two tenants', secondTenantId: 'tenant-b' },
  ])('#184 TC3 no serial number is used twice: $runs', async ({ secondTenantId }) => {
    const first = setUp({ tenantId: 'tenant-a' });
    const second = setUp({ tenantId: secondTenantId });

    await first.service.seedSampleData('GENERAL');
    await second.service.seedSampleData('GENERAL');

    const serialNumbers = [...first.assetRepo.saved, ...second.assetRepo.saved].map((asset) => asset.serialNumber);
    expect(serialNumbers).toHaveLength(10);
    expect(new Set(serialNumbers).size).toBe(10);
  });

  it('#530 TC3 a tenant with work orders gets no sample data', async () => {
    const { service, workOrderRepo, siteRepo, assetRepo, pmScheduleRepo, checklistRepo } = setUp({ tenantId: 'tenant-a' });
    workOrderRepo.existing.push({ tenantId: 'tenant-a' });

    await expect(service.seedSampleData('GENERAL')).rejects.toThrow(ConflictException);

    for (const repository of [workOrderRepo, siteRepo, assetRepo, pmScheduleRepo, checklistRepo]) {
      expect(repository.saved).toEqual([]);
    }
  });

  it('#530 TC3 the work orders of another tenant do not count', async () => {
    const { service, workOrderRepo } = setUp({ tenantId: 'tenant-a' });
    workOrderRepo.existing.push({ tenantId: 'tenant-b' });

    await service.seedSampleData('GENERAL');

    expect(workOrderRepo.saved).toHaveLength(3);
  });
});
