import { Asset, AssetRepository, AssetRiskScore, EventBus, IntegrationEvent } from '@aiopsxpert/domain';
import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PredictiveCronService } from './predictive-cron.service';
import { TrendAnalysisService } from './trend-analysis.service';

const TENANT_ID = 'tenant-a';
/** What `findAll` returns when no limit is given. */
const DEFAULT_LIMIT = 20;

// A test double has only what the path under test uses; T comes from the parameter it is passed to.
function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
  return implemented as T;
}

function riskOf(assetId: string): AssetRiskScore {
  return stub<AssetRiskScore>({ tenantId: TENANT_ID, assetId, probabilityOfFailure: 0.2 });
}

function dailyRunOver(assetIds: string[]) {
  const assets = assetIds.map((id) => stub<Asset>({ id, tenantId: TENANT_ID, siteId: `site-of-${id}` }));
  const analyzeAsset = vi.fn<TrendAnalysisService['analyzeAsset']>(async (_tenantId, assetId) => ({
    trend: null,
    risk: riskOf(assetId),
  }));
  const saveRisk = vi.fn(async (risk: AssetRiskScore) => risk);
  const publish = vi.fn<EventBus['publish']>(async () => stub<IntegrationEvent>());
  const assetRepo: Partial<AssetRepository> = {
    // Limited, so that reading the assets with `findAll` again fails the test.
    findAll: async () => assets.slice(0, DEFAULT_LIMIT),
    listAllByTenant: async (tenantId) => (tenantId === TENANT_ID ? assets : []),
  };
  const service = new PredictiveCronService(
    stub(assetRepo),
    stub({ upsert: saveRisk }) /* riskRepo */,
    stub({ analyzeAsset }) /* predictiveService */,
    stub({ publish }) /* eventBus */,
    stub() /* tenantRepo */,
    stub() /* lockService */,
    stub() /* metrics */,
    stub() /* maintenanceQueue */,
  );
  return { service, analyzeAsset, saveRisk, publish };
}

describe('PredictiveCronService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('#360 TC1 every asset of the tenant is analysed', async () => {
    const assetIds = Array.from({ length: 25 }, (_, index) => `asset-${index}`);
    const { service, analyzeAsset } = dailyRunOver(assetIds);

    await service.runOnceForTenant(TENANT_ID);

    expect(analyzeAsset.mock.calls).toEqual(assetIds.map((assetId) => [TENANT_ID, assetId]));
  });

  it('#360 TC2 one failing asset does not stop the others', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn');
    const { service, analyzeAsset, saveRisk } = dailyRunOver(['asset-1', 'asset-2', 'asset-3']);
    const error = new Error('readings cannot be read');
    analyzeAsset.mockRejectedValueOnce(error);

    await service.runOnceForTenant(TENANT_ID);

    expect(saveRisk.mock.calls).toEqual([[riskOf('asset-2')], [riskOf('asset-3')]]);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/asset-1 .*tenant-a/), error);
  });

  it("#484 TC1 a reported risk holds the asset's site", async () => {
    const { service, analyzeAsset, publish } = dailyRunOver(['asset-1']);
    analyzeAsset.mockResolvedValueOnce({ trend: null, risk: { ...riskOf('asset-1'), probabilityOfFailure: 0.9 } });

    await service.runOnceForTenant(TENANT_ID);

    expect(publish).toHaveBeenCalledOnce();
    expect(publish.mock.calls[0][0].payload).toMatchObject({ assetId: 'asset-1', siteId: 'site-of-asset-1' });
  });
});
