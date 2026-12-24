import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  AssetRepository,
  PmScheduleRepository,
  SiteRepository,
  TenantContext,
  WorkforceRepository
} from '@aiopsxpert/domain';
import { TenantSampleDataService } from './tenant-sample-data.service';

// One site, five assets, three work orders and two PM schedules.
const SEEDED_ROW_COUNT = 1 + 5 + 3 + 2;

/** Stands in for a repository: seeding only ever calls `save`. */
class RecordingRepository {
  readonly savedIds: string[] = [];

  async save<Row extends { id: string }>(row: Row): Promise<Row> {
    this.savedIds.push(row.id);
    return row;
  }
}

function setUp() {
  const siteRepo = new RecordingRepository();
  const assetRepo = new RecordingRepository();
  const workOrderRepo = new RecordingRepository();
  const pmScheduleRepo = new RecordingRepository();
  // Partial<> keeps `save` type-checked; the methods left out, and the whole workforce repository, are never called by seeding.
  const service = new TenantSampleDataService(
    TenantContext.create({ tenantId: 'tenant-a' }),
    assetRepo as Partial<AssetRepository> as AssetRepository,
    siteRepo as Partial<SiteRepository> as SiteRepository,
    workOrderRepo,
    pmScheduleRepo as Partial<PmScheduleRepository> as PmScheduleRepository,
    {} as WorkforceRepository
  );
  return { service, siteRepo, assetRepo, workOrderRepo, pmScheduleRepo };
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
    }
  );
});
