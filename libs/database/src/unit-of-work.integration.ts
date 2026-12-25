import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AuditLog, BreakdownSlaTarget, WorkOrderPriority } from '@aiopsxpert/domain';
import { AppDataSource } from './data-source';
import { BreakdownSlaTargetEntity } from './entities/breakdown-sla-target.entity';
import { AuditLogEntity } from './entities/compliance.entity';
import { TypeOrmAuditLogRepository } from './repositories/typeorm-audit-log.repository';
import { TypeOrmBreakdownSlaTargetRepository } from './repositories/typeorm-breakdown-sla-target.repository';
import { TypeOrmUnitOfWork } from './typeorm-unit-of-work';

const AUDITED_TYPE = 'BREAKDOWN_SLA_TARGET';

describe('Unit of work over breakdown SLA targets and audit rows', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let unitOfWork: TypeOrmUnitOfWork;
  let targetRepo: TypeOrmBreakdownSlaTargetRepository;
  let auditRepo: TypeOrmAuditLogRepository;

  function targetFor(tenantId: string, priority: WorkOrderPriority): BreakdownSlaTarget {
    return { id: uuidv4(), tenantId, priority, responseMinutes: 15, repairMinutes: 60, version: 1 };
  }

  function auditRowFor(target: BreakdownSlaTarget): AuditLog {
    return {
      id: uuidv4(),
      tenantId: target.tenantId,
      userId: 'user-1',
      action: 'CREATE',
      entityType: AUDITED_TYPE,
      entityId: target.id,
      changes: { new: { responseMinutes: target.responseMinutes } },
      timestamp: new Date('2026-12-24T06:00:00Z'),
    };
  }

  function rowTheDatabaseRefuses(target: BreakdownSlaTarget): AuditLog {
    return { ...auditRowFor(target), id: 'not-a-uuid' };
  }

  async function saveWithAudit(target: BreakdownSlaTarget): Promise<void> {
    await targetRepo.saveAll([target]);
    await auditRepo.save(auditRowFor(target));
  }

  async function storedAuditRows(target: BreakdownSlaTarget): Promise<number> {
    return (await auditRepo.findByEntity(target.tenantId, AUDITED_TYPE, target.id)).length;
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    unitOfWork = new TypeOrmUnitOfWork(AppDataSource);
    targetRepo = new TypeOrmBreakdownSlaTargetRepository(AppDataSource.getRepository(BreakdownSlaTargetEntity));
    auditRepo = new TypeOrmAuditLogRepository(AppDataSource.getRepository(AuditLogEntity));
  });

  beforeEach(deleteRowsOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteRowsOfBothTenants();
    await AppDataSource.destroy();
  });

  async function deleteRowsOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(BreakdownSlaTargetEntity).delete({ tenantId });
      await AppDataSource.getRepository(AuditLogEntity).delete({ tenantId });
    }
  }

  it('#216 TC1 a failed unit of work stores neither the target nor its audit row', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const failure = new Error('the work failed');

    const outcome = unitOfWork.runInTransaction(async () => {
      await saveWithAudit(target);
      throw failure;
    });

    await expect(outcome).rejects.toBe(failure);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
    expect(await storedAuditRows(target)).toBe(0);
  });

  it('#216 TC1 a failed unit of work also undoes a save that was not awaited', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const failure = new Error('the work failed');
    let unawaitedSaves: Promise<unknown> = Promise.resolve();

    const outcome = unitOfWork.runInTransaction(async () => {
      unawaitedSaves = Promise.all([targetRepo.saveAll([target]), auditRepo.save(auditRowFor(target))]);
      throw failure;
    });

    await expect(outcome).rejects.toBe(failure);
    await unawaitedSaves;
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
    expect(await storedAuditRows(target)).toBe(0);
  });

  it('#216 TC1 a failed unit of work refuses what follows from a save that was not awaited', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const failure = new Error('the work failed');
    let targetThenAudit: Promise<unknown> = Promise.resolve();

    const outcome = unitOfWork.runInTransaction(async () => {
      targetThenAudit = Promise.allSettled([saveWithAudit(target)]);
      throw failure;
    });

    await expect(outcome).rejects.toBe(failure);
    expect(await targetThenAudit).toEqual([{ status: 'rejected', reason: failure }]);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
    expect(await storedAuditRows(target)).toBe(0);
  });

  it('#216 TC1 an error the callback caught still fails the unit of work', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);

    const outcome = unitOfWork.runInTransaction(async () => {
      await targetRepo.saveAll([target]);
      await auditRepo.save(rowTheDatabaseRefuses(target)).catch(() => undefined);
    });

    await expect(outcome).rejects.toMatchObject({
      name: 'QueryFailedError',
      message: expect.stringContaining('not-a-uuid'),
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
  });

  it('#216 TC1 a version conflict undoes the work before it and is still named', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);

    // The first save is not committed yet, so only a read in the same transaction can find the version to name.
    const outcome = unitOfWork.runInTransaction(async () => {
      await saveWithAudit(target);
      await targetRepo.saveAll([targetFor(TENANT_A, WorkOrderPriority.High)]);
    });

    await expect(outcome).rejects.toMatchObject({
      name: 'VersionConflictError',
      message: 'BreakdownSlaTarget high expected version 0, received 1',
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
    expect(await storedAuditRows(target)).toBe(0);
  });

  it('#216 TC1 a unit of work whose commit fails stores nothing', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const failure = new Error('the commit failed');
    const queryRunner = AppDataSource.createQueryRunner();
    vi.spyOn(queryRunner, 'commitTransaction').mockRejectedValue(failure);
    vi.spyOn(AppDataSource, 'createQueryRunner').mockReturnValueOnce(queryRunner);

    // Only the audit row: a target would also need the replaced commit for its savepoint.
    const outcome = unitOfWork.runInTransaction(() => auditRepo.save(auditRowFor(target)));

    await expect(outcome).rejects.toBe(failure);
    expect(await storedAuditRows(target)).toBe(0);
  });

  it('#216 TC2 a finished unit of work stores the target and its audit row', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const targetTable = AppDataSource.getRepository(BreakdownSlaTargetEntity);

    await unitOfWork.runInTransaction(async () => {
      await saveWithAudit(target);
      expect(await targetRepo.listByTenant(TENANT_A)).toEqual([target]);
      expect(await storedAuditRows(target)).toBe(1);
      // A plain TypeORM repository reads on another connection, where nothing is committed yet.
      expect(await targetTable.countBy({ tenantId: TENANT_A })).toBe(0);
    });

    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([target]);
    expect(await storedAuditRows(target)).toBe(1);
  });

  it('#216 TC2 saves that are not awaited one by one are all stored before the unit of work ends', async () => {
    const critical = targetFor(TENANT_A, WorkOrderPriority.Critical);
    const high = targetFor(TENANT_A, WorkOrderPriority.High);
    let finishedSaves = 0;
    const countWhenFinished = () => (finishedSaves += 1);

    await unitOfWork.runInTransaction(async () => {
      void targetRepo.saveAll([critical]).then(countWhenFinished);
      void targetRepo.saveAll([high]).then(countWhenFinished);
    });

    expect(finishedSaves).toBe(2);
    const stored = await targetRepo.listByTenant(TENANT_A);
    expect(stored).toHaveLength(2);
    expect(stored).toEqual(expect.arrayContaining([critical, high]));
  });

  it('#216 TC2 what follows directly from a save that was not awaited is stored with it', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    let isFinished = false;

    await unitOfWork.runInTransaction(async () => {
      void saveWithAudit(target).then(() => (isFinished = true));
    });

    expect(isFinished).toBe(true);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([target]);
    expect(await storedAuditRows(target)).toBe(1);
  });

  it('#216 TC3 a failed unit of work leaves another one untouched', async () => {
    const targetOfA = targetFor(TENANT_A, WorkOrderPriority.High);
    const targetOfB = targetFor(TENANT_B, WorkOrderPriority.High);
    const failure = new Error('the work of tenant A failed');
    const savedByA = signal();
    const savedByB = signal();

    // Each one waits for the other's save, so both are open at the same moment.
    const outcomes = await Promise.allSettled([
      unitOfWork.runInTransaction(async () => {
        await saveWithAudit(targetOfA);
        savedByA.send();
        await savedByB.received;
        throw failure;
      }),
      unitOfWork.runInTransaction(async () => {
        await saveWithAudit(targetOfB);
        savedByB.send();
        await savedByA.received;
      }),
    ]);

    expect(outcomes).toEqual([
      { status: 'rejected', reason: failure },
      { status: 'fulfilled', value: undefined },
    ]);
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
    expect(await storedAuditRows(targetOfA)).toBe(0);
    expect(await targetRepo.listByTenant(TENANT_B)).toEqual([targetOfB]);
    expect(await storedAuditRows(targetOfB)).toBe(1);
  });

  it('#216 TC4 work that outlives the unit of work uses its own connection', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const unitOfWorkEnded = signal();
    let lateWork: Promise<void> = Promise.resolve();

    async function saveAfterTheEnd(): Promise<void> {
      await unitOfWorkEnded.received;
      // Outside a unit of work, one refused row does not stop the next save.
      await auditRepo.save(rowTheDatabaseRefuses(target)).catch(() => undefined);
      await saveWithAudit(target);
    }

    await unitOfWork.runInTransaction(async () => {
      lateWork = saveAfterTheEnd();
    });
    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([]);
    unitOfWorkEnded.send();
    await lateWork;

    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([target]);
    expect(await storedAuditRows(target)).toBe(1);
  });

  it('#216 TC4 saves made during the commit use their own connection and do not affect each other', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const commitStarted = signal();
    const savesMade = signal();
    const queryRunner = AppDataSource.createQueryRunner();
    const commitTransaction = queryRunner.commitTransaction.bind(queryRunner);
    vi.spyOn(queryRunner, 'commitTransaction').mockImplementation(async () => {
      commitStarted.send();
      await savesMade.received;
      await commitTransaction();
    });
    vi.spyOn(AppDataSource, 'createQueryRunner').mockReturnValueOnce(queryRunner);
    let lateSaves: Promise<unknown> = Promise.resolve();

    async function saveDuringTheCommit(): Promise<void> {
      await commitStarted.received;
      const saves = [auditRepo.save(rowTheDatabaseRefuses(target)), saveWithAudit(target)];
      savesMade.send();
      await Promise.allSettled(saves);
    }

    await unitOfWork.runInTransaction(async () => {
      lateSaves = saveDuringTheCommit();
    });
    await lateSaves;

    expect(await targetRepo.listByTenant(TENANT_A)).toEqual([target]);
    expect(await storedAuditRows(target)).toBe(1);
  });

  it('#216 TC5 audit rows are read as before outside a unit of work', async () => {
    const target = targetFor(TENANT_A, WorkOrderPriority.High);
    const older = await auditRepo.save({ ...auditRowFor(target), timestamp: new Date('2026-12-24T05:00:00Z') });
    const newer = await auditRepo.save(auditRowFor(target));
    // Tenant B's row is the newest and has the same user, type and entity, so only the tenant filter keeps it out.
    await auditRepo.save({ ...auditRowFor(target), tenantId: TENANT_B, timestamp: new Date('2026-12-24T07:00:00Z') });

    const latest = await auditRepo.findLatestForChain(TENANT_A, AUDITED_TYPE, target.id);
    const ofUser = await auditRepo.findByUser(TENANT_A, 'user-1');
    const ofUserUntilFive = await auditRepo.findByUser(TENANT_A, 'user-1', undefined, older.timestamp);
    const secondPage = await auditRepo.findByTenantPaginated(TENANT_A, 1, 1, { entityType: AUDITED_TYPE });

    expect(latest?.id).toBe(newer.id);
    expect(ofUser.map((row) => row.id)).toEqual([newer.id, older.id]);
    expect(ofUserUntilFive.map((row) => row.id)).toEqual([older.id]);
    expect(secondPage.items.map((row) => row.id)).toEqual([older.id]);
    expect(secondPage.total).toBe(2);
  });
});

function signal(): { received: Promise<void>; send: () => void } {
  let send: () => void = () => undefined;
  const received = new Promise<void>((resolve) => {
    send = resolve;
  });
  return { received, send };
}
