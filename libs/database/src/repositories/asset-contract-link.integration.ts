import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Asset } from '@aiopsxpert/domain';
import { AssetOwnership, AssetStatus, AssetType } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { AssetEntity } from '../entities/asset.entity';
import { TypeOrmUnitOfWork } from '../typeorm-unit-of-work';
import { TypeOrmAssetRepository } from './typeorm-asset.repository';

describe('The contract of an asset', () => {
  const TENANT_ID = uuidv4();
  const assetRepo = new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity));

  beforeAll(() => AppDataSource.initialize());

  afterAll(async () => {
    await AppDataSource.getRepository(AssetEntity).delete({ tenantId: TENANT_ID });
    await AppDataSource.destroy();
  });

  /** Stores a leased press with a contract and returns it as it is read again. */
  async function storeLeasedPress(): Promise<Asset> {
    const id = uuidv4();
    await assetRepo.save({
      id,
      tenantId: TENANT_ID,
      name: `Press ${id}`,
      categoryId: 'presses',
      assetType: AssetType.Machine,
      serialNumber: `SN-${id}`,
      siteId: 'site-1',
      status: AssetStatus.Active,
      mobility: 'fixed',
      deployment: 'indoor',
      ownership: AssetOwnership.Leased,
      ownershipContractRef: uuidv4(),
      requiresCalibration: false,
      calibrationStatus: 'ok',
      gpsEnabled: false,
    });
    return readPress(id);
  }

  async function readPress(id: string): Promise<Asset> {
    const press = await assetRepo.findById(TENANT_ID, id);
    if (!press) throw new Error(`Asset ${id} was not stored`);
    return press;
  }

  it('#395 an asset saved without a contract loses the stored one', async () => {
    const press = await storeLeasedPress();
    expect(press.ownershipContractRef).toBeTypeOf('string');

    await assetRepo.save({ ...press, ownership: AssetOwnership.Owned, ownershipContractRef: undefined });

    const readAgain = await readPress(press.id);
    expect(readAgain.ownership).toBe(AssetOwnership.Owned);
    expect(readAgain.ownershipContractRef).toBeUndefined();
  });

  it('#395 a saved asset is rolled back with its unit of work', async () => {
    const press = await storeLeasedPress();
    const unitOfWork = new TypeOrmUnitOfWork(AppDataSource);

    const failedWork = unitOfWork.runInTransaction(async () => {
      const readInside = await readPress(press.id);
      await assetRepo.save({ ...readInside, ownershipContractRef: undefined });
      throw new Error('The audit row was refused');
    });

    await expect(failedWork).rejects.toThrow('The audit row was refused');
    expect((await readPress(press.id)).ownershipContractRef).toBe(press.ownershipContractRef);
  });

  it('#395 a second change waits for the first and reads what it stored', async () => {
    const press = await storeLeasedPress();
    const unitOfWork = new TypeOrmUnitOfWork(AppDataSource);
    const firstContractId = uuidv4();
    // Resolves once the first change holds the lock.
    let reportFirstRead = () => {};
    const firstHasRead = new Promise<void>((resolve) => (reportFirstRead = resolve));

    const firstChange = unitOfWork.runInTransaction(async () => {
      await assetRepo.findByIdForUpdate(TENANT_ID, press.id);
      reportFirstRead();
      // Time for the second change to read the old contract, which it does when nothing makes it wait.
      await delay(300);
      await assetRepo.save({ ...press, ownershipContractRef: firstContractId });
    });
    await firstHasRead;
    const readBySecondChange = await unitOfWork.runInTransaction(() => assetRepo.findByIdForUpdate(TENANT_ID, press.id));
    await firstChange;

    expect(readBySecondChange?.ownershipContractRef).toBe(firstContractId);
  });
});
