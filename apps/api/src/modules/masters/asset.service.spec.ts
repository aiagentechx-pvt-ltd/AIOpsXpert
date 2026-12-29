import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import type {
  Asset,
  AssetCategoryRepository,
  AssetDecisionRepository,
  AssetRepository,
  AssetTransferLogRepository,
  DowntimeRepository,
  ExtensionProfileRepository,
  MachineProfile,
  PricingPlanRepository,
  SubscriptionRepository,
  VehicleProfile,
} from '@aiopsxpert/domain';
import { AssetOwnership, AssetStatus, AssetType, PlanEnforcementEngine, TenantContext } from '@aiopsxpert/domain';
import { AssetTransferEngine } from '@aiopsxpert/workflow';
import { AssetService } from './asset.service';

const TENANT_ID = 'tenant-a';
const TIMES_AND_VERSION = {
  createdAt: new Date('2026-12-01T06:30:00.000Z'),
  updatedAt: new Date('2026-12-02T07:45:00.000Z'),
  version: 3,
};
const STORED_PUMP: Asset = {
  id: 'pump-1',
  tenantId: TENANT_ID,
  name: 'Pump',
  categoryId: 'pumps',
  assetType: AssetType.Machine,
  serialNumber: 'SN-1',
  siteId: 'site-1',
  status: AssetStatus.Active,
  mobility: 'fixed',
  deployment: 'indoor',
  ownership: AssetOwnership.Owned,
  requiresCalibration: false,
  calibrationStatus: 'ok',
  gpsEnabled: false,
  ...TIMES_AND_VERSION,
};

/** `profiles` are stored for the assets they name, also when `assets` does not hold them. */
function assetService(
  assets: Asset[] = [STORED_PUMP],
  profiles: { vehicles?: VehicleProfile[]; machines?: MachineProfile[] } = {},
) {
  const { vehicles = [], machines = [] } = profiles;
  const assetRepo: Partial<AssetRepository> = {
    findById: vi.fn(async () => STORED_PUMP),
    findBySerialNumber: vi.fn(async () => STORED_PUMP),
    // Like the real one, which gives 20 at most.
    findAll: vi.fn(async () => assets.slice(0, 20)),
    listAllByTenant: vi.fn(async () => assets),
    save: vi.fn(async (asset) => ({ ...asset, ...TIMES_AND_VERSION })),
  };
  const profileRepo: Partial<ExtensionProfileRepository> = {
    findVehicleProfileByAssetId: vi.fn(async (_, assetId) => vehicles.find((p) => p.assetId === assetId) ?? null),
    findMachineProfileByAssetId: vi.fn(async (_, assetId) => machines.find((p) => p.assetId === assetId) ?? null),
    findVehicleProfilesByTenant: vi.fn(async () => vehicles),
    findMachineProfilesByTenant: vi.fn(async () => machines),
  };
  // Without a subscription, no plan limit is checked.
  const subscriptionRepo: Partial<SubscriptionRepository> = { findByTenantId: async () => null };

  // The repositories given as `{}` are never called by the methods under test.
  const service = new AssetService(
    {} as AssetCategoryRepository,
    assetRepo as AssetRepository,
    profileRepo as ExtensionProfileRepository,
    {} as AssetTransferLogRepository,
    {} as DowntimeRepository,
    subscriptionRepo as SubscriptionRepository,
    {} as PricingPlanRepository,
    {} as AssetDecisionRepository,
    TenantContext.create({ tenantId: TENANT_ID }),
    new PlanEnforcementEngine(),
    new AssetTransferEngine(),
  );
  return { service, assetRepo, profileRepo };
}

function pumpWithIndex(index: number): Asset {
  return { ...STORED_PUMP, id: `asset-${index}`, serialNumber: `SN-${index}` };
}

function vehicleProfileOf(assetId: string): VehicleProfile {
  return {
    ...TIMES_AND_VERSION,
    id: `vehicle-of-${assetId}`,
    tenantId: TENANT_ID,
    assetId,
    vehicleType: 'truck',
    engineType: 'diesel',
    transmission: 'manual',
    registrationNumber: 'REG-1',
    odometerUnit: 'km',
  };
}

function machineProfileOf(assetId: string): MachineProfile {
  return {
    ...TIMES_AND_VERSION,
    id: `machine-of-${assetId}`,
    tenantId: TENANT_ID,
    assetId,
    machineType: 'press',
    requiresLockoutTagout: true,
  };
}

/** How often loading a list of this many assets calls the repositories. */
async function countListCalls(assetCount: number): Promise<number> {
  const { service, assetRepo, profileRepo } = assetService(Array.from({ length: assetCount }, (_, i) => pumpWithIndex(i)));
  await service.listAssets();
  const methods = [...Object.values(assetRepo), ...Object.values(profileRepo)];
  return methods.reduce((calls, method) => calls + vi.mocked(method).mock.calls.length, 0);
}

describe('AssetService', () => {
  const { service } = assetService();

  it.each([
    { route: 'GET /assets/:id', answer: () => service.getAsset('pump-1') },
    { route: 'GET /assets/qr/:qrCode', answer: () => service.getAssetByQr('SN-1') },
    { route: 'GET /assets', answer: async () => (await service.listAssets())[0] },
    {
      route: 'POST /assets',
      answer: () =>
        service.createAsset({
          name: 'Pump',
          categoryId: 'pumps',
          status: AssetStatus.Active,
          ownership: AssetOwnership.Owned,
        }),
    },
  ])('#330 TC4 the answer holds the times as text: $route', async ({ answer }) => {
    expect(await answer()).toMatchObject({
      name: 'Pump',
      createdAt: '2026-12-01T06:30:00.000Z',
      updatedAt: '2026-12-02T07:45:00.000Z',
      version: 3,
    });
  });

  it('#332 TC1 every asset is listed with its own profile and serial number', async () => {
    // More than the 20 of `findAll`, and all with the same name, so that only the serial number tells them apart.
    const assets = Array.from({ length: 25 }, (_, index) => pumpWithIndex(index));
    const truck = vehicleProfileOf('asset-3');
    const press = machineProfileOf('asset-24');
    const {
      service: fleetService,
      assetRepo,
      profileRepo,
    } = assetService(assets, {
      vehicles: [vehicleProfileOf('deleted-asset'), truck],
      machines: [press],
    });

    const listed = await fleetService.listAssets();

    for (const read of [
      assetRepo.listAllByTenant,
      profileRepo.findVehicleProfilesByTenant,
      profileRepo.findMachineProfilesByTenant,
    ]) {
      expect(read).toHaveBeenCalledWith(TENANT_ID);
    }

    expect(listed.map(({ id, serialNumber }) => ({ id, serialNumber }))).toEqual(
      assets.map(({ id, serialNumber }) => ({ id, serialNumber })),
    );
    expect(listed[3]).toMatchObject({ vehicleProfile: truck, machineProfile: null });
    expect(listed[24]).toMatchObject({ vehicleProfile: null, machineProfile: press });
    expect(listed.filter((asset) => asset.vehicleProfile || asset.machineProfile)).toHaveLength(2);
  });

  it('#332 TC2 the number of repository calls does not grow with the list', async () => {
    expect(await countListCalls(50)).toBe(await countListCalls(1));
  });
});
