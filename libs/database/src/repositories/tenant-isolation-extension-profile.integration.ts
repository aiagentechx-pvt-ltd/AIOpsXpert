import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { MachineProfile, VehicleProfile } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmProfileRepository } from './typeorm-profile.repository';
import {
  MachineProfileEntity,
  MedicalEquipmentProfileEntity,
  VehicleProfileEntity,
} from '../entities/extension-profile.entity';

describe('Tenant Isolation Integration (Machine and vehicle profiles)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants' profiles hang off the same asset id, so only the tenant filter can tell them apart.
  const SHARED_ASSET_ID = uuidv4();
  const ASSET_ONLY_B_PROFILES = uuidv4();

  let profileRepo: TypeOrmProfileRepository;

  function machineProfileFor(tenantId: string): MachineProfile {
    return {
      id: uuidv4(),
      tenantId,
      assetId: SHARED_ASSET_ID,
      machineType: `lockstitch-${tenantId.slice(0, 8)}`,
      requiresLockoutTagout: false,
    };
  }

  function vehicleProfileFor(tenantId: string): VehicleProfile {
    return {
      id: uuidv4(),
      tenantId,
      assetId: SHARED_ASSET_ID,
      vehicleType: 'forklift',
      engineType: 'electric',
      transmission: 'automatic',
      registrationNumber: `REG-${tenantId.slice(0, 8)}`,
      odometerUnit: 'km',
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    profileRepo = new TypeOrmProfileRepository(
      AppDataSource.getRepository(VehicleProfileEntity),
      AppDataSource.getRepository(MachineProfileEntity),
      AppDataSource.getRepository(MedicalEquipmentProfileEntity),
    );

    for (const tenantId of [TENANT_A, TENANT_B]) {
      await profileRepo.saveMachineProfile(machineProfileFor(tenantId));
      await profileRepo.saveVehicleProfile(vehicleProfileFor(tenantId));
    }
    await profileRepo.saveMachineProfile({ ...machineProfileFor(TENANT_B), assetId: ASSET_ONLY_B_PROFILES });
    await profileRepo.saveVehicleProfile({ ...vehicleProfileFor(TENANT_B), assetId: ASSET_ONLY_B_PROFILES });
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(MachineProfileEntity).delete({ tenantId });
      await AppDataSource.getRepository(VehicleProfileEntity).delete({ tenantId });
    }

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#19 TC3 tenant A cannot read tenant B's machine or vehicle profile", async () => {
    // Asked both ways: one fixed row order cannot satisfy both without the tenant filter.
    for (const tenantId of [TENANT_A, TENANT_B]) {
      const machineProfile = await profileRepo.findMachineProfileByAssetId(tenantId, SHARED_ASSET_ID);
      const vehicleProfile = await profileRepo.findVehicleProfileByAssetId(tenantId, SHARED_ASSET_ID);

      expect(machineProfile?.tenantId).toBe(tenantId);
      expect(machineProfile?.machineType).toBe(machineProfileFor(tenantId).machineType);
      expect(vehicleProfile?.tenantId).toBe(tenantId);
      expect(vehicleProfile?.registrationNumber).toBe(vehicleProfileFor(tenantId).registrationNumber);
    }

    expect(await profileRepo.findMachineProfileByAssetId(TENANT_A, ASSET_ONLY_B_PROFILES)).toBeNull();
    expect(await profileRepo.findVehicleProfileByAssetId(TENANT_A, ASSET_ONLY_B_PROFILES)).toBeNull();
  });
});
