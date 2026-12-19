import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { ProductionRun } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmProductionRunRepository } from './typeorm-production-run.repository';
import { ProductionRunEntity } from '../entities/production-run.entity';

describe('Tenant Isolation Integration (Production runs)', () => {
  // tenantId, id, assetId and siteId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const SHARED_SITE_ID = uuidv4();
  const SHARED_ASSET_ID = uuidv4();
  const DAY_START = new Date('2026-12-19T00:00:00Z');
  const DAY_END = new Date('2026-12-19T23:59:59Z');
  const RUN_START = new Date('2026-12-19T06:00:00Z');

  let productionRunRepo: TypeOrmProductionRunRepository;

  function runningRunFor(tenantId: string): ProductionRun {
    return {
      id: uuidv4(),
      tenantId,
      assetId: SHARED_ASSET_ID,
      siteId: SHARED_SITE_ID,
      startTime: RUN_START,
      plannedProductionTimeMinutes: 480,
      idealCycleTimeSeconds: 30,
      totalPiecesProduced: 0,
      goodPiecesProduced: 0,
      scrapPiecesProduced: 0,
      status: 'running',
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    productionRunRepo = new TypeOrmProductionRunRepository(AppDataSource.getRepository(ProductionRunEntity));

    await productionRunRepo.save(runningRunFor(TENANT_A));
    await productionRunRepo.save(runningRunFor(TENANT_B));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(ProductionRunEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(ProductionRunEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#17 TC3 tenant A's OEE runs for a site exclude tenant B", async () => {
    // Both tenants' runs share the site, asset and day, so only the tenant filter can tell them apart.
    const runsOnSiteForA = await productionRunRepo.listBySiteAndDate(SHARED_SITE_ID, DAY_START, DAY_END, TENANT_A);
    const activeRunOnAssetForA = await productionRunRepo.findActiveByAsset(SHARED_ASSET_ID, TENANT_A);
    // Asked both ways: one fixed row order cannot satisfy both without the tenant filter.
    const activeRunOnAssetForB = await productionRunRepo.findActiveByAsset(SHARED_ASSET_ID, TENANT_B);

    expect(runsOnSiteForA).toHaveLength(1);
    expect(runsOnSiteForA[0].tenantId).toBe(TENANT_A);
    expect(activeRunOnAssetForA?.tenantId).toBe(TENANT_A);
    expect(activeRunOnAssetForB?.tenantId).toBe(TENANT_B);
  });
});
