import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { BreakdownSlaTarget, WorkOrderPriority } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { BreakdownSlaTargetEntity } from '../entities/breakdown-sla-target.entity';
import { TypeOrmBreakdownSlaTargetRepository } from './typeorm-breakdown-sla-target.repository';

// Errors are checked by name and message: the API's exception filter picks the HTTP status by error name.
// Targets are written in alphabetical order of priority, so "critical" is written before "high".
describe('Concurrent first saves of breakdown SLA targets', () => {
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

  it('#215 TC1 two first targets for one priority at the same moment: one is saved, the other is a version conflict', async () => {
    const firstTargets = [targetFor(TENANT_A, WorkOrderPriority.High), targetFor(TENANT_A, WorkOrderPriority.High)];

    const outcomes = await Promise.allSettled(firstTargets.map((target) => targetRepo.saveAll([target])));

    const saved = outcomes.flatMap((outcome) => (outcome.status === 'fulfilled' ? outcome.value : []));
    const errors = outcomes.flatMap((outcome) => (outcome.status === 'rejected' ? [outcome.reason] : []));
    expect(saved).toHaveLength(1);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      name: 'VersionConflictError',
      message: 'BreakdownSlaTarget high expected version 0, received 1',
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual(saved);
  });

  it('#215 TC2 a clash on one new target saves none of the request', async () => {
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    const revisedHigh = { ...high, responseMinutes: 10, version: 2 };
    await targetRepo.saveAll([high]);
    await targetRepo.saveAll([revisedHigh]);
    // Tenant B's target is at version 1, so the error shows whose target was read.
    await targetRepo.saveAll([targetFor(TENANT_B, WorkOrderPriority.High)]);

    await expect(
      targetRepo.saveAll([targetFor(TENANT_A, WorkOrderPriority.Critical), targetFor(TENANT_A, WorkOrderPriority.High)]),
    ).rejects.toMatchObject({
      name: 'VersionConflictError',
      message: 'BreakdownSlaTarget high expected version 0, received 2',
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([revisedHigh]);
  });

  it('#215 TC2 a revision saved with a clashing new target is undone', async () => {
    const critical = targetFor(TENANT_A, WorkOrderPriority.Critical);
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    await targetRepo.saveAll([critical, high]);

    await expect(
      targetRepo.saveAll([{ ...critical, responseMinutes: 5, version: 2 }, targetFor(TENANT_A, WorkOrderPriority.High)]),
    ).rejects.toMatchObject({
      name: 'VersionConflictError',
      message: 'BreakdownSlaTarget high expected version 0, received 1',
    });
    const stored = await targetRepo.listByTenant(TENANT_A);
    expect(stored).toHaveLength(2);
    expect(stored).toEqual(expect.arrayContaining([critical, high]));
  });

  it('#215 TC3 other database errors are not reported as a conflict', async () => {
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    await targetRepo.saveAll([high]);
    const criticalWithUsedId = { ...targetFor(TENANT_A, WorkOrderPriority.Critical), id: high.id };

    // "critical" fails on the primary key before the new "high" could clash on its priority.
    await expect(
      targetRepo.saveAll([criticalWithUsedId, targetFor(TENANT_A, WorkOrderPriority.High)]),
    ).rejects.toMatchObject({ name: 'QueryFailedError', message: expect.stringMatching(/"PK_/) });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([high]);
  });
});
