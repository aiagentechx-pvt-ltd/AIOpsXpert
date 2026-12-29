import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Asset } from '@aiopsxpert/domain';
import { AssetOwnership, AssetStatus, AssetType } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { AssetEntity } from '../entities/asset.entity';
import { TypeOrmAssetRepository } from './typeorm-asset.repository';

describe('Asset times and version', () => {
  const TENANT_ID = uuidv4();
  const CATEGORY_ID = 'pumps';

  let assetRepo: TypeOrmAssetRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    assetRepo = new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(AssetEntity).delete({ tenantId: TENANT_ID });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  function newPump(): Asset {
    const id = uuidv4();
    return {
      id,
      tenantId: TENANT_ID,
      name: `Pump ${id}`,
      categoryId: CATEGORY_ID,
      assetType: AssetType.Machine,
      serialNumber: `SN-${id}`,
      siteId: 'site-1',
      status: AssetStatus.Active,
      mobility: 'fixed',
      deployment: 'indoor',
      ownership: AssetOwnership.Owned,
      requiresCalibration: false,
      calibrationStatus: 'ok',
      gpsEnabled: false,
    };
  }

  async function storedTimesAndVersion(assetId: string): Promise<Pick<AssetEntity, 'createdAt' | 'updatedAt' | 'version'>> {
    const { createdAt, updatedAt, version } = await AppDataSource.getRepository(AssetEntity).findOneByOrFail({
      tenantId: TENANT_ID,
      id: assetId,
    });
    return { createdAt, updatedAt, version };
  }

  it.each<{ readBy: string; read: (pump: Asset) => Promise<Asset | null | undefined> }>([
    { readBy: 'id', read: (pump) => assetRepo.findById(TENANT_ID, pump.id) },
    { readBy: 'serial number', read: (pump) => assetRepo.findBySerialNumber(TENANT_ID, pump.serialNumber) },
    {
      readBy: 'category',
      read: async (pump) => (await assetRepo.findByCategory(TENANT_ID, CATEGORY_ID)).find(({ id }) => id === pump.id),
    },
    { readBy: 'search', read: async (pump) => (await assetRepo.search(TENANT_ID, pump.serialNumber))[0] },
    {
      readBy: 'the list',
      read: async (pump) => (await assetRepo.findAll(TENANT_ID)).find(({ id }) => id === pump.id),
    },
    {
      readBy: 'the paged list',
      read: async (pump) => (await assetRepo.findByTenant(TENANT_ID)).items.find(({ id }) => id === pump.id),
    },
  ])('#330 TC1 a read asset has its times and version: by $readBy', async ({ read }) => {
    const pump = newPump();
    await assetRepo.save(pump);

    expect(await read(pump)).toMatchObject(await storedTimesAndVersion(pump.id));
  });

  it('#330 TC2 a new asset is returned with its times and version', async () => {
    const savedPump = await assetRepo.save(newPump());

    expect(savedPump).toMatchObject(await storedTimesAndVersion(savedPump.id));
  });

  it('#330 TC3 saving again keeps the creation time and raises the version', async () => {
    const pump = newPump();
    await assetRepo.save(pump);
    const firstSave = await storedTimesAndVersion(pump.id);
    const readPump = await assetRepo.findById(TENANT_ID, pump.id);
    if (!readPump) throw new Error(`Asset ${pump.id} was not stored`);

    // The database sets these three, so the values given here must not be stored.
    const givenTime = new Date('2020-01-01T00:00:00Z');
    await assetRepo.save({ ...readPump, name: 'Renamed pump', createdAt: givenTime, updatedAt: givenTime, version: 40 });

    const pumpAfterSecondSave = await assetRepo.findById(TENANT_ID, pump.id);
    expect(pumpAfterSecondSave).toMatchObject({
      name: 'Renamed pump',
      createdAt: firstSave.createdAt,
      version: firstSave.version + 1,
    });
    expect(pumpAfterSecondSave?.updatedAt?.getTime()).toBeGreaterThanOrEqual(firstSave.updatedAt.getTime());
  });
});
