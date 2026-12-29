import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AssetOwnership, AssetStatus, AssetType, MachineProfile, VehicleProfile } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { AssetEntity } from '../entities/asset.entity';
import { MachineProfileEntity, MedicalEquipmentProfileEntity, VehicleProfileEntity } from '../entities/extension-profile.entity';
import { TypeOrmAssetRepository } from './typeorm-asset.repository';
import { TypeOrmProfileRepository } from './typeorm-profile.repository';

/** All assets and profiles of a tenant in one query each. Needs DATABASE_URL to name a migrated database. */
describe('Asset list of a tenant', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const FIRST_CREATED_AT = new Date('2026-03-01T08:00:00.000Z');
  const ONE_MINUTE_MS = 60_000;
  /** More than the 20 that `findAll` returns by default. */
  const ASSET_COUNT = 24;

  let assetRepo: TypeOrmAssetRepository;
  let profileRepo: TypeOrmProfileRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    assetRepo = new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity));
    profileRepo = new TypeOrmProfileRepository(
      AppDataSource.getRepository(VehicleProfileEntity),
      AppDataSource.getRepository(MachineProfileEntity),
      AppDataSource.getRepository(MedicalEquipmentProfileEntity),
    );
  });

  afterEach(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(VehicleProfileEntity).delete({ tenantId });
      await AppDataSource.getRepository(MachineProfileEntity).delete({ tenantId });
      await AppDataSource.getRepository(AssetEntity).delete({ tenantId });
    }
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  /** Returns the id of a new asset. The entity repository is used because `save` does not store a given `createdAt`. */
  async function storedAsset(
    overrides: Partial<Pick<AssetEntity, 'tenantId' | 'createdAt' | 'isDeleted'>> = {},
  ): Promise<string> {
    const id = uuidv4();
    await AppDataSource.getRepository(AssetEntity).insert({
      id,
      tenantId: TENANT_A,
      name: `Pump ${id}`,
      categoryId: 'pumps',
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
      createdAt: FIRST_CREATED_AT,
      ...overrides,
    });
    return id;
  }

  function saveVehicleProfile(assetId: string, tenantId = TENANT_A): Promise<VehicleProfile> {
    return profileRepo.saveVehicleProfile({
      id: uuidv4(),
      tenantId,
      assetId,
      vehicleType: 'truck',
      engineType: 'diesel',
      transmission: 'manual',
      registrationNumber: `REG-${assetId}`,
      odometerUnit: 'km',
    });
  }

  function saveMachineProfile(assetId: string, tenantId = TENANT_A): Promise<MachineProfile> {
    return profileRepo.saveMachineProfile({
      id: uuidv4(),
      tenantId,
      assetId,
      machineType: 'pump',
      requiresLockoutTagout: false,
    });
  }

  it('#331 TC1 every asset of the tenant is listed', async () => {
    const idsOldestFirst: string[] = [];
    for (let minute = 0; minute < ASSET_COUNT; minute += 1) {
      const createdAt = new Date(FIRST_CREATED_AT.getTime() + minute * ONE_MINUTE_MS);
      idsOldestFirst.push(await storedAsset({ createdAt }));
    }
    await storedAsset({ isDeleted: true });

    const assets = await assetRepo.listAllByTenant(TENANT_A);

    expect(assets.map(({ id }) => id)).toEqual([...idsOldestFirst].reverse());
  });

  it('#331 assets created at the same moment come by id', async () => {
    const ids = [await storedAsset(), await storedAsset(), await storedAsset(), await storedAsset()];

    const assets = await assetRepo.listAllByTenant(TENANT_A);

    expect(assets.map(({ id }) => id)).toEqual([...ids].sort());
  });

  it("#331 TC2 another tenant's assets and profiles are never returned", async () => {
    const assetId = await storedAsset({ tenantId: TENANT_B });
    await saveVehicleProfile(assetId, TENANT_B);
    await saveMachineProfile(assetId, TENANT_B);

    expect(await assetRepo.listAllByTenant(TENANT_A)).toEqual([]);
    expect(await profileRepo.findVehicleProfilesByTenant(TENANT_A)).toEqual([]);
    expect(await profileRepo.findMachineProfilesByTenant(TENANT_A)).toEqual([]);
    // Tenant B gets them, so the empty lists above are not empty for another reason.
    expect(await assetRepo.listAllByTenant(TENANT_B)).toHaveLength(1);
    expect(await profileRepo.findVehicleProfilesByTenant(TENANT_B)).toHaveLength(1);
    expect(await profileRepo.findMachineProfilesByTenant(TENANT_B)).toHaveLength(1);
  });

  it('#331 TC3 each profile names its asset', async () => {
    const [truckId, vanId, pumpId] = [await storedAsset(), await storedAsset(), await storedAsset()];
    await storedAsset();
    const truckProfile = await saveVehicleProfile(truckId);
    const vanProfile = await saveVehicleProfile(vanId);
    const pumpProfile = await saveMachineProfile(pumpId);

    const vehicleProfiles = await profileRepo.findVehicleProfilesByTenant(TENANT_A);
    const machineProfiles = await profileRepo.findMachineProfilesByTenant(TENANT_A);

    const assetByProfile = new Map([...vehicleProfiles, ...machineProfiles].map(({ id, assetId }) => [id, assetId]));
    expect(assetByProfile).toEqual(
      new Map([
        [truckProfile.id, truckId],
        [vanProfile.id, vanId],
        [pumpProfile.id, pumpId],
      ]),
    );
    expect(machineProfiles).toHaveLength(1);
  });
});
