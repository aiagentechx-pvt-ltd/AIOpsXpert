import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AssetTransferLog, AssetTransferStatus } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmTransferLogRepository } from './typeorm-transfer-log.repository';
import { AssetTransferLogEntity } from '../entities/asset.entity';

describe('Tenant Isolation Integration (Asset transfers)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let transferRepo: TypeOrmTransferLogRepository;
  let pendingTransferOfB: AssetTransferLog;

  function initiatedTransferFor(tenantId: string): AssetTransferLog {
    return {
      id: uuidv4(),
      tenantId,
      assetId: uuidv4(),
      fromSiteId: uuidv4(),
      toSiteId: uuidv4(),
      transferredBy: 'stores-lead',
      transferredAt: new Date('2026-12-19T08:00:00Z'),
      reason: 'Line rebalancing',
      status: AssetTransferStatus.Initiated,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    transferRepo = new TypeOrmTransferLogRepository(AppDataSource.getRepository(AssetTransferLogEntity));

    await transferRepo.save(initiatedTransferFor(TENANT_A));
    pendingTransferOfB = await transferRepo.save(initiatedTransferFor(TENANT_B));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(AssetTransferLogEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(AssetTransferLogEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#18 TC3 tenant A's pending transfers exclude tenant B", async () => {
    const pendingForA = await transferRepo.findPendingByTenant(TENANT_A);
    // Asked both ways: one fixed row order cannot satisfy both without the tenant filter.
    const pendingForB = await transferRepo.findPendingByTenant(TENANT_B);
    const transferOfBAsSeenByA = await transferRepo.findById(TENANT_A, pendingTransferOfB.id);

    expect(pendingForA).toHaveLength(1);
    expect(pendingForA[0].tenantId).toBe(TENANT_A);
    expect(pendingForB).toHaveLength(1);
    expect(pendingForB[0].tenantId).toBe(TENANT_B);
    expect(transferOfBAsSeenByA).toBeNull();
  });
});
