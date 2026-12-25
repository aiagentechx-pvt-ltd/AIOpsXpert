import { inspect } from 'node:util';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { TenantDekEntity } from '../entities/tenant-dek.entity';
import { TypeOrmTenantDekRepository } from './typeorm-tenant-dek.repository';

const ROUNDS_OF_THE_RACE = 20;

describe('Tenant Isolation Integration (tenant data encryption keys)', () => {
  // tenantId is a `uuid` column, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const FIRST_KEY = Buffer.from('first wrapped key');
  const SECOND_KEY = Buffer.from('second wrapped key');

  let dekRepo: TypeOrmTenantDekRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    dekRepo = new TypeOrmTenantDekRepository(AppDataSource.getRepository(TenantDekEntity));
  });

  beforeEach(deleteKeysOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteKeysOfBothTenants();
    await AppDataSource.destroy();
  });

  async function deleteKeysOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(TenantDekEntity).delete({ tenantId });
    }
  }

  it('#294 TC1 a stored key is never overwritten', async () => {
    expect(await dekRepo.createIfAbsent(TENANT_A, FIRST_KEY)).toEqual(FIRST_KEY);

    expect(await dekRepo.createIfAbsent(TENANT_A, SECOND_KEY)).toEqual(FIRST_KEY);
    expect(await dekRepo.find(TENANT_A)).toEqual(FIRST_KEY);
  });

  it('#294 TC2 two callers at the same time get the same key', async () => {
    for (let round = 0; round < ROUNDS_OF_THE_RACE; round += 1) {
      await deleteKeysOfBothTenants();

      const keysReturned = await Promise.all([
        dekRepo.createIfAbsent(TENANT_A, FIRST_KEY),
        dekRepo.createIfAbsent(TENANT_A, SECOND_KEY),
      ]);

      const storedKey = await dekRepo.find(TENANT_A);
      expect([FIRST_KEY, SECOND_KEY]).toContainEqual(storedKey);
      expect(keysReturned).toEqual([storedKey, storedKey]);
      expect(await AppDataSource.getRepository(TenantDekEntity).countBy({ tenantId: TENANT_A })).toBe(1);
    }
  });

  it('#294 TC3 a tenant reads only its own key', async () => {
    await dekRepo.createIfAbsent(TENANT_A, FIRST_KEY);
    expect(await dekRepo.find(TENANT_B)).toBeNull();

    await dekRepo.createIfAbsent(TENANT_B, SECOND_KEY);
    expect(await dekRepo.find(TENANT_A)).toEqual(FIRST_KEY);
    expect(await dekRepo.find(TENANT_B)).toEqual(SECOND_KEY);
  });

  it('#294 TC4 the key comes back byte for byte on a new connection', async () => {
    const everyByteValue = Buffer.from(Array.from({ length: 256 }, (_, value) => value));
    await dekRepo.createIfAbsent(TENANT_A, everyByteValue);

    const secondDataSource = await new DataSource(AppDataSource.options).initialize();
    try {
      const repoOnNewConnection = new TypeOrmTenantDekRepository(secondDataSource.getRepository(TenantDekEntity));
      expect(await repoOnNewConnection.find(TENANT_A)).toEqual(everyByteValue);
    } finally {
      await secondDataSource.destroy();
    }
  });

  it('#294 a refused save puts no key in the error', async () => {
    const refusal: unknown = await dekRepo.createIfAbsent('not-a-uuid', FIRST_KEY).catch((error: unknown) => error);

    expect(refusal).toMatchObject({
      message: expect.stringMatching(/^The data encryption key of tenant not-a-uuid was not stored: invalid input syntax/),
    });
    // `inspect` prints a Buffer as pairs of hex digits, wherever in the error it is.
    const keyAsPrinted = inspect(FIRST_KEY).slice('<Buffer '.length, -1);
    expect(inspect(refusal, { depth: null, showHidden: true })).not.toContain(keyAsPrinted);
  });

  it('#294 a soft-deleted key is reported and not replaced', async () => {
    await dekRepo.createIfAbsent(TENANT_A, FIRST_KEY);
    await AppDataSource.getRepository(TenantDekEntity).update({ tenantId: TENANT_A }, { isDeleted: true });

    expect(await dekRepo.find(TENANT_A)).toBeNull();
    await expect(dekRepo.createIfAbsent(TENANT_A, SECOND_KEY)).rejects.toThrow(/has a deleted data encryption key/);
  });
});
