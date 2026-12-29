import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import type {
  Asset,
  AssetCategoryRepository,
  AssetDecisionRepository,
  AssetRepository,
  AssetTransferLogRepository,
  DowntimeRepository,
  ExtensionProfileRepository,
  PricingPlanRepository,
  SubscriptionRepository,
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

function assetService(): AssetService {
  const assetRepo: Partial<AssetRepository> = {
    findById: async () => STORED_PUMP,
    findBySerialNumber: async () => STORED_PUMP,
    findAll: async () => [STORED_PUMP],
    save: async (asset) => ({ ...asset, ...TIMES_AND_VERSION }),
  };
  const profileRepo: Partial<ExtensionProfileRepository> = {
    findVehicleProfileByAssetId: async () => null,
    findMachineProfileByAssetId: async () => null,
  };
  // Without a subscription, no plan limit is checked.
  const subscriptionRepo: Partial<SubscriptionRepository> = { findByTenantId: async () => null };

  // The repositories given as `{}` are never called by the methods under test.
  return new AssetService(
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
}

describe('AssetService', () => {
  const service = assetService();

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
});
