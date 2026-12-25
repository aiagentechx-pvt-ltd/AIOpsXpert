import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { BreakdownSlaTarget, WorkOrderPriority } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { BreakdownSlaTargetEntity } from '../entities/breakdown-sla-target.entity';
import { TypeOrmBreakdownSlaTargetRepository } from './typeorm-breakdown-sla-target.repository';

/** One more than a PostgreSQL integer column can hold. */
const MINUTES_THE_DATABASE_REFUSES = 2_147_483_648;

describe('Tenant Isolation Integration (Breakdown SLA targets)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let targetRepo: TypeOrmBreakdownSlaTargetRepository;

  function targetFor(tenantId: string, priority: WorkOrderPriority): BreakdownSlaTarget {
    return { id: uuidv4(), tenantId, priority, responseMinutes: 15, repairMinutes: 60, version: 1 };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    targetRepo = new TypeOrmBreakdownSlaTargetRepository(AppDataSource.getRepository(BreakdownSlaTargetEntity));
  });

  beforeEach(deleteTargetsOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteTargetsOfBothTenants();
    await AppDataSource.destroy();
  });

  async function deleteTargetsOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(BreakdownSlaTargetEntity).delete({ tenantId });
    }
  }

  it("#89 TC1 tenant A never sees tenant B's SLA targets", async () => {
    const highForA = targetFor(TENANT_A, WorkOrderPriority.High);
    const highForB = targetFor(TENANT_B, WorkOrderPriority.High);
    await targetRepo.saveAll([highForA]);
    await targetRepo.saveAll([highForB]);

    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([highForA]);
    expect(await targetRepo.listByTenant(TENANT_B)).toEqual([highForB]);
  });

  it("#89 TC1 a revision under tenant A never changes tenant B's target", async () => {
    const highForB = targetFor(TENANT_B, WorkOrderPriority.High);
    await targetRepo.saveAll([highForB]);

    await expect(
      targetRepo.saveAll([{ ...highForB, tenantId: TENANT_A, responseMinutes: 5, version: 2 }]),
    ).rejects.toThrow(/not saved/);
    expect(await targetRepo.listByTenant(TENANT_B)).toEqual([highForB]);
  });

  it('#89 TC2 one target per tenant and priority', async () => {
    const highForA = targetFor(TENANT_A, WorkOrderPriority.High);
    const highForB = targetFor(TENANT_B, WorkOrderPriority.High);
    await targetRepo.saveAll([highForA]);
    await targetRepo.saveAll([highForB]);

    await expect(targetRepo.saveAll([targetFor(TENANT_A, WorkOrderPriority.High)])).rejects.toMatchObject({
      name: 'VersionConflictError',
      message: 'BreakdownSlaTarget high expected version 0, received 1',
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([highForA]);
    expect(await targetRepo.listByTenant(TENANT_B)).toEqual([highForB]);
  });

  // Targets are written in alphabetical order of priority, so "medium" goes last, after the valid ones.
  it('#89 TC3 saving targets is all or nothing', async () => {
    const refused = { ...targetFor(TENANT_A, WorkOrderPriority.Medium), repairMinutes: MINUTES_THE_DATABASE_REFUSES };

    await expect(
      targetRepo.saveAll([
        targetFor(TENANT_A, WorkOrderPriority.Critical),
        targetFor(TENANT_A, WorkOrderPriority.High),
        targetFor(TENANT_A, WorkOrderPriority.Low),
        refused,
      ]),
    ).rejects.toThrow(/out of range/);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
  });

  it('#89 TC3 a revision is undone when another target in the same save is refused', async () => {
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    await targetRepo.saveAll([high]);
    const refused = { ...targetFor(TENANT_A, WorkOrderPriority.Medium), repairMinutes: MINUTES_THE_DATABASE_REFUSES };

    await expect(targetRepo.saveAll([{ ...high, responseMinutes: 5, version: 2 }, refused])).rejects.toThrow(/out of range/);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([high]);
  });

  it('#89 a revision replaces the stored minutes and version', async () => {
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    await targetRepo.saveAll([high]);
    const revised = { ...high, responseMinutes: 10, repairMinutes: 45, version: 2 };

    expect(await targetRepo.saveAll([revised])).toEqual([revised]);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([revised]);
  });

  it('#89 a stale revision is a version conflict and nothing is saved', async () => {
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    await targetRepo.saveAll([high]);
    const winningEdit = { ...high, responseMinutes: 10, version: 2 };
    await targetRepo.saveAll([winningEdit]);

    await expect(
      targetRepo.saveAll([targetFor(TENANT_A, WorkOrderPriority.Critical), { ...high, responseMinutes: 5, version: 2 }]),
    ).rejects.toMatchObject({
      name: 'VersionConflictError',
      message: `BreakdownSlaTarget ${high.id} expected version 1, received 2`,
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([winningEdit]);
  });
});
