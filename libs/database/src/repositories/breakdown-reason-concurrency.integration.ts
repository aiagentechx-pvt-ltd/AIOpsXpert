import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { BreakdownReason } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { BreakdownReasonEntity } from '../entities/breakdown-reason.entity';
import { TypeOrmBreakdownReasonRepository } from './typeorm-breakdown-reason.repository';

// Errors are checked by name and message: the API's exception filter picks the HTTP status by error name.
describe('Concurrent changes to the breakdown reason list', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let reasonRepo: TypeOrmBreakdownReasonRepository;

  function reasonFor(tenantId: string, name: string): BreakdownReason {
    return { id: uuidv4(), tenantId, name, isActive: true, version: 1 };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    reasonRepo = new TypeOrmBreakdownReasonRepository(AppDataSource.getRepository(BreakdownReasonEntity));
  });

  beforeEach(deleteReasonsOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteReasonsOfBothTenants();
    await AppDataSource.destroy();
  });

  async function deleteReasonsOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(BreakdownReasonEntity).delete({ tenantId });
    }
  }

  it.each(['Belt snapped', 'BELT SNAPPED'])(
    '#154 TC1 a name taken a moment ago is refused with a clear error (%s)',
    async (requestedName) => {
      const taken = await reasonRepo.save(reasonFor(TENANT_A, 'Belt snapped'));

      await expect(reasonRepo.save(reasonFor(TENANT_A, requestedName))).rejects.toMatchObject({
        name: 'ValidationError',
        message: `Breakdown reason name "${requestedName}" is already used by "Belt snapped"`
      });
      expect(await reasonRepo.listByTenant(TENANT_A)).toEqual([taken]);
    }
  );

  it('#154 TC1 a rename to a name taken a moment ago is refused with a clear error', async () => {
    const renamed = await reasonRepo.save(reasonFor(TENANT_A, 'Motor failure'));
    await reasonRepo.save(reasonFor(TENANT_A, 'Belt snapped'));

    await expect(reasonRepo.save({ ...renamed, name: 'belt snapped', version: 2 })).rejects.toMatchObject({
      name: 'ValidationError',
      message: 'Breakdown reason name "belt snapped" is already used by "Belt snapped"'
    });
    expect(await reasonRepo.findById(TENANT_A, renamed.id)).toEqual(renamed);
  });

  it('#154 TC2 a revision that lost the race is a version conflict', async () => {
    const original = await reasonRepo.save(reasonFor(TENANT_A, 'Bearing seized'));
    const winningEdit = await reasonRepo.save({ ...original, name: 'Bearing seized (main drive)', version: 2 });

    await expect(reasonRepo.save({ ...original, name: 'Bearing worn', version: 2 })).rejects.toMatchObject({
      name: 'VersionConflictError',
      message: `BreakdownReason ${original.id} expected version 1, received 2`
    });
    expect(await reasonRepo.findById(TENANT_A, original.id)).toEqual(winningEdit);
  });

  it('#154 TC3 another tenant can use the same name', async () => {
    await reasonRepo.save(reasonFor(TENANT_A, 'Belt snapped'));
    const sameNameForB = await reasonRepo.save(reasonFor(TENANT_B, 'Belt snapped'));

    expect(await reasonRepo.listByTenant(TENANT_B)).toEqual([sameNameForB]);
  });
});
