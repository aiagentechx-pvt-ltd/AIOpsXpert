import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AssetBaselineV2, AssetBaselineV2LookupKey, DriftEvent } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmAssetBaselineV2Repository, TypeOrmDriftEventRepository } from './typeorm-predictive-v2.repository';
import { AssetBaselineV2Entity } from '../entities/asset-baseline-v2.entity';
import { DriftEventEntity } from '../entities/drift-event.entity';

describe('Tenant Isolation Integration (Predictive baselines and drift events)', () => {
  // tenantId, assetId and id are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants use the same asset id, so only the tenant filter can keep B's rows out.
  const SHARED_ASSET_ID = uuidv4();
  const READING_TYPE = 'vibration_rms';
  const DAY_TYPE = 'weekday';
  const DETECTED_AT = new Date('2026-12-21T06:00:00Z');
  const DRIFT_WINDOW_START = new Date('2026-12-21T00:00:00Z');

  let baselineRepo: TypeOrmAssetBaselineV2Repository;
  let driftRepo: TypeOrmDriftEventRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    baselineRepo = new TypeOrmAssetBaselineV2Repository(AppDataSource.getRepository(AssetBaselineV2Entity));
    driftRepo = new TypeOrmDriftEventRepository(AppDataSource.getRepository(DriftEventEntity));

    for (const tenantId of [TENANT_A, TENANT_B]) {
      const baseline = await baselineRepo.upsert(weekdayBaseline(tenantId));
      await driftRepo.save(driftEvent(tenantId, baseline.id));
    }
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(DriftEventEntity).delete({ tenantId });
      await AppDataSource.getRepository(AssetBaselineV2Entity).delete({ tenantId });
    }
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  function weekdayBaseline(tenantId: string): AssetBaselineV2 {
    return {
      id: uuidv4(),
      tenantId,
      assetId: SHARED_ASSET_ID,
      readingType: READING_TYPE,
      dayType: DAY_TYPE,
      ewmaMean: 4.2,
      ewmaVariance: 0.3,
      mad: 0.2,
      median: 4.1,
      p99: 5.6,
      p01: 3.0,
      decayFactor: 0.05,
      sampleCount: 120,
      updatedAt: DETECTED_AT,
    };
  }

  function driftEvent(tenantId: string, baselineId: string): DriftEvent {
    return {
      id: uuidv4(),
      tenantId,
      assetId: SHARED_ASSET_ID,
      readingType: READING_TYPE,
      baselineId,
      ksStatistic: 0.42,
      pValue: 0.001,
      detectedAt: DETECTED_AT,
      retrainQueued: true,
    };
  }

  it("#27 TC2 tenant A's drift events exclude tenant B", async () => {
    const driftEventsForA = await driftRepo.recentForAsset(TENANT_A, SHARED_ASSET_ID, DRIFT_WINDOW_START);

    expect(driftEventsForA).toHaveLength(1);
    expect(driftEventsForA[0].tenantId).toBe(TENANT_A);
  });

  it("#27 TC2 tenant A's baselines exclude tenant B", async () => {
    const lookupKey: Omit<AssetBaselineV2LookupKey, 'tenantId'> = {
      assetId: SHARED_ASSET_ID,
      readingType: READING_TYPE,
      dayType: DAY_TYPE,
    };
    // Asked from both tenants: one fixed row order cannot satisfy both without the tenant filter.
    const weekdayBaselineForA = await baselineRepo.findOne({ ...lookupKey, tenantId: TENANT_A });
    const weekdayBaselineForB = await baselineRepo.findOne({ ...lookupKey, tenantId: TENANT_B });
    const baselinesOnAssetForA = await baselineRepo.findByAsset(TENANT_A, SHARED_ASSET_ID);

    expect(weekdayBaselineForA?.tenantId).toBe(TENANT_A);
    expect(weekdayBaselineForB?.tenantId).toBe(TENANT_B);
    expect(baselinesOnAssetForA).toHaveLength(1);
    expect(baselinesOnAssetForA[0].tenantId).toBe(TENANT_A);
  });
});
