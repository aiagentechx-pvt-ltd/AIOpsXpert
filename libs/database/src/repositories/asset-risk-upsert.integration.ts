import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TrendDirection, type AssetRiskScore } from '@aiopsxpert/domain';
import { RuleBasedPredictor } from '@aiopsxpert/predictive';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { AssetRiskScoreEntity } from '../entities/asset-risk-score.entity';
import { TypeOrmAssetRiskRepository } from './typeorm-iot.repository';

/** `countHighRisk` counts scores with a probability above 0.7. */
const HIGH_PROBABILITY = 0.9;
const LOW_PROBABILITY = 0.2;

describe('Asset risk score', () => {
  // tenantId, assetId and id are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants use the same asset id, so only the tenant filter can keep B's row out.
  const SHARED_ASSET_ID = uuidv4();

  let riskRepo: TypeOrmAssetRiskRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    riskRepo = new TypeOrmAssetRiskRepository(AppDataSource.getRepository(AssetRiskScoreEntity));
  });

  beforeEach(deleteScoresOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteScoresOfBothTenants();
    await AppDataSource.destroy();
  });

  async function deleteScoresOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(AssetRiskScoreEntity).delete({ tenantId });
    }
  }

  function riskScore(overrides: Partial<AssetRiskScore> = {}): AssetRiskScore {
    return {
      id: uuidv4(),
      tenantId: TENANT_A,
      assetId: SHARED_ASSET_ID,
      score: 90,
      criticality: 'high',
      factors: {},
      calculatedAt: new Date(),
      probabilityOfFailure: HIGH_PROBABILITY,
      estimatedTimeUntilFailureHours: 48,
      criticalityScore: 50,
      totalRiskScore: 45,
      updatedAt: new Date(),
      ...overrides,
    };
  }

  function storedRows(tenantId: string): Promise<AssetRiskScoreEntity[]> {
    return AppDataSource.getRepository(AssetRiskScoreEntity).findBy({ tenantId, assetId: SHARED_ASSET_ID });
  }

  it('#324 TC1 a second score for an asset updates the first row', async () => {
    const firstScore = await riskRepo.upsert(riskScore());

    const secondScore = await riskRepo.upsert(
      riskScore({
        probabilityOfFailure: LOW_PROBABILITY,
        estimatedTimeUntilFailureHours: 24,
        criticalityScore: 60,
        totalRiskScore: 12,
      }),
    );

    expect(secondScore.id).toBe(firstScore.id);
    const rows = await storedRows(TENANT_A);
    expect(rows).toHaveLength(1);
    // Decimal columns come back as text.
    expect(rows[0]).toMatchObject({
      id: firstScore.id,
      probabilityOfFailure: '0.2000',
      estimatedTimeUntilFailureHours: 24,
      criticalityScore: 60,
      totalRiskScore: '12.00',
    });
  });

  it('#324 TC1 a second score without an estimate clears the earlier estimate', async () => {
    await riskRepo.upsert(riskScore({ estimatedTimeUntilFailureHours: 48 }));
    await riskRepo.upsert(riskScore({ estimatedTimeUntilFailureHours: undefined }));

    const [row] = await storedRows(TENANT_A);
    expect(row.estimatedTimeUntilFailureHours).toBeNull();
  });

  it('#324 the row that changed last is updated when an asset has several', async () => {
    const columns = {
      tenantId: TENANT_A,
      assetId: SHARED_ASSET_ID,
      probabilityOfFailure: HIGH_PROBABILITY,
      criticalityScore: 50,
      totalRiskScore: 45,
    };
    const olderRow = { ...columns, id: uuidv4(), updatedAt: new Date('2026-12-01T06:00:00Z') };
    const newerRow = { ...columns, id: uuidv4(), updatedAt: new Date('2026-12-02T06:00:00Z') };
    // The newer one first, so that the order of storing does not decide.
    await AppDataSource.getRepository(AssetRiskScoreEntity).insert([newerRow, olderRow]);

    const saved = await riskRepo.upsert(riskScore({ probabilityOfFailure: LOW_PROBABILITY }));

    expect(saved.id).toBe(newerRow.id);
    const olderRowAfter = (await storedRows(TENANT_A)).find((row) => row.id === olderRow.id);
    expect(olderRowAfter).toMatchObject({ probabilityOfFailure: '0.9000', updatedAt: olderRow.updatedAt });
  });

  it("#324 TC2 a score never changes another tenant's row for the same asset", async () => {
    await riskRepo.upsert(riskScore({ tenantId: TENANT_B }));
    const rowsOfBBefore = await storedRows(TENANT_B);

    await riskRepo.upsert(riskScore({ probabilityOfFailure: LOW_PROBABILITY }));

    expect(await storedRows(TENANT_B)).toEqual(rowsOfBBefore);
    expect(await storedRows(TENANT_A)).toHaveLength(1);
  });

  it('#324 TC3 a high risk asset scored twice is counted once', async () => {
    await riskRepo.upsert(riskScore());
    await riskRepo.upsert(riskScore());

    expect(await riskRepo.countHighRisk(TENANT_A)).toBe(1);
  });

  it.each([
    { direction: TrendDirection.Increasing, slope: 0.3, hours: 332 },
    { direction: TrendDirection.Stable, slope: 0, hours: null },
    { direction: TrendDirection.Decreasing, slope: -0.3, hours: null },
  ])('#473 TC1 a predicted score can be saved: $direction', async ({ direction, slope, hours }) => {
    const risk = new RuleBasedPredictor().predict(
      {
        id: uuidv4(),
        tenantId: TENANT_A,
        assetId: SHARED_ASSET_ID,
        readingType: 'vibration',
        direction,
        slope,
        confidence: 0.8,
        periodStart: new Date('2026-12-01T00:00:00Z'),
        periodEnd: new Date('2026-12-08T00:00:00Z'),
      },
      { productionImpact: 4, safetyImpact: 3, redundancyFactor: 2 },
    );

    await riskRepo.upsert(risk);

    expect(await storedRows(TENANT_A)).toEqual([expect.objectContaining({ id: risk.id, estimatedTimeUntilFailureHours: hours })]);
  });
});
