import 'reflect-metadata';
import { isUUID } from 'class-validator';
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
  Site,
  SiteRepository,
  SubscriptionRepository,
  TenantSubscription,
  VehicleProfile,
} from '@aiopsxpert/domain';
import {
  AssetOwnership,
  AssetStatus,
  AssetType,
  EntityNotFoundError,
  PlanEnforcementEngine,
  SiteType,
  TenantContext,
  ValidationError,
} from '@aiopsxpert/domain';
import { AssetTransferEngine } from '@aiopsxpert/workflow';
import { CreateAssetDto } from '@aiopsxpert/api-contracts';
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

const PLANT = siteOf(TENANT_ID, 'aaaaaaaa-0000-4000-8000-000000000001');
const WAREHOUSE = siteOf(TENANT_ID, 'aaaaaaaa-0000-4000-8000-000000000002');
const SITE_OF_OTHER_TENANT = siteOf('tenant-b', 'bbbbbbbb-0000-4000-8000-000000000001');
const SUBSCRIPTION: TenantSubscription = {
  id: 'subscription-1',
  tenantId: TENANT_ID,
  planId: 'plan-1',
  status: 'active',
  billingCycle: 'monthly',
  currentPeriodStart: new Date('2026-12-01T00:00:00.000Z'),
  currentPeriodEnd: new Date('2027-01-01T00:00:00.000Z'),
  cancelAtPeriodEnd: false,
  usage: { assetsCount: 4, usersCount: 1, sitesCount: 1, monthlyWorkOrderCount: 0, storageBytes: 0 },
};

function siteOf(tenantId: string, id: string): Site {
  return {
    id,
    tenantId,
    name: 'Site',
    address: 'Road 1',
    latitude: 17.4,
    longitude: 78.5,
    siteType: SiteType.Factory,
    geofenceRadiusMeters: 100,
  };
}

/** Like the database: finds a site whatever the case of its id, and fails for an id that is not a uuid. */
function siteRepository(sites: Site[]): Partial<SiteRepository> {
  return {
    findById: async (tenantId, id) => {
      if (!isUUID(id, 'loose')) throw new Error('invalid input syntax for type uuid');
      return sites.find((site) => site.tenantId === tenantId && site.id === id.toLowerCase()) ?? null;
    },
    findAll: async (tenantId) => sites.filter((site) => site.tenantId === tenantId),
  };
}

function newPress(site: { siteId?: string } = {}): CreateAssetDto {
  return {
    name: 'Press',
    categoryId: 'presses',
    status: AssetStatus.Active,
    ownership: AssetOwnership.Owned,
    machineProfile: { machineType: 'press' },
    ...site,
  };
}

/** `profiles` are stored for the assets they name, also when `assets` does not hold them. */
function assetService(
  assets: Asset[] = [STORED_PUMP],
  profiles: { vehicles?: VehicleProfile[]; machines?: MachineProfile[] } = {},
  sites: Site[] = [PLANT],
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
    saveMachineProfile: vi.fn(async (profile) => profile),
  };
  const subscriptionRepo: Partial<SubscriptionRepository> = {
    findByTenantId: async () => SUBSCRIPTION,
    updateUsage: vi.fn(),
  };
  // Without a plan, no plan limit is checked.
  const planRepo: Partial<PricingPlanRepository> = { findById: async () => null };

  // The repositories given as `{}` are never called by the methods under test.
  const service = new AssetService(
    {} as AssetCategoryRepository,
    assetRepo as AssetRepository,
    profileRepo as ExtensionProfileRepository,
    {} as AssetTransferLogRepository,
    {} as DowntimeRepository,
    subscriptionRepo as SubscriptionRepository,
    planRepo as PricingPlanRepository,
    {} as AssetDecisionRepository,
    siteRepository(sites) as SiteRepository,
    TenantContext.create({ tenantId: TENANT_ID }),
    new PlanEnforcementEngine(),
    new AssetTransferEngine(),
  );
  return { service, assetRepo, profileRepo, subscriptionRepo };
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

  it.each([
    { case: 'as the database holds its id', siteId: WAREHOUSE.id },
    { case: 'with its id in capital letters', siteId: WAREHOUSE.id.toUpperCase() },
  ])('#479 TC1 a new asset is stored at the chosen site, $case', async ({ siteId }) => {
    const { service: serviceWithTwoSites, assetRepo } = assetService([], {}, [PLANT, WAREHOUSE]);

    await serviceWithTwoSites.createAsset(newPress({ siteId }));

    expect(assetRepo.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Press', siteId: WAREHOUSE.id }));
  });

  it.each([
    { case: 'of another tenant', siteId: SITE_OF_OTHER_TENANT.id },
    { case: 'that does not exist', siteId: 'cccccccc-0000-4000-8000-000000000003' },
    { case: 'with an id that is not a uuid', siteId: 'site-default' },
    { case: 'with an empty id', siteId: '' },
  ])('#479 TC2 an unknown site is refused before anything is stored: one $case', async ({ siteId }) => {
    const {
      service: serviceWithOneSite,
      assetRepo,
      profileRepo,
      subscriptionRepo,
    } = assetService([], {}, [PLANT, SITE_OF_OTHER_TENANT]);

    await expect(serviceWithOneSite.createAsset(newPress({ siteId }))).rejects.toThrow(new EntityNotFoundError('Site', siteId));

    for (const store of [assetRepo.save, profileRepo.saveMachineProfile, subscriptionRepo.updateUsage]) {
      expect(store).not.toHaveBeenCalled();
    }
  });

  it.each([
    { case: 'left out', request: newPress() },
    { case: 'sent as null', request: Object.assign(newPress(), { siteId: null }) },
  ])('#479 TC3 without a site: the only site is used, $case', async ({ request }) => {
    const { service: serviceWithOneSite, assetRepo } = assetService([], {}, [PLANT, SITE_OF_OTHER_TENANT]);

    await serviceWithOneSite.createAsset(request);

    expect(assetRepo.save).toHaveBeenCalledWith(expect.objectContaining({ siteId: PLANT.id }));
  });

  it.each([
    { case: 'refused when the tenant has none', sites: [SITE_OF_OTHER_TENANT] },
    { case: 'refused when the tenant has two', sites: [PLANT, WAREHOUSE] },
  ])('#479 TC3 without a site: $case', async ({ sites }) => {
    const { service: serviceWithoutOnlySite, assetRepo } = assetService([], {}, sites);

    await expect(serviceWithoutOnlySite.createAsset(newPress())).rejects.toThrow(ValidationError);

    expect(assetRepo.save).not.toHaveBeenCalled();
  });
});
