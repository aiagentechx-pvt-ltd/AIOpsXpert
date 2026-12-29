import { Asset, AssetRepository, AssetType, OeeRecord, TenantContext } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { OeeService } from './oee.service';

const TENANT_ID = 'tenant-a';
/** What `findAll` returns when no limit is given. */
const DEFAULT_LIMIT = 20;

// A test double has only what the path under test uses; T comes from the parameter it is passed to.
function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
  return implemented as T;
}

describe('OeeService', () => {
  it('#359 TC4 every record is compared under its asset type', async () => {
    const machines = Array.from({ length: 25 }, (_, index) =>
      stub<Asset>({ id: `machine-${index}`, tenantId: TENANT_ID, assetType: AssetType.Machine }),
    );
    const records = machines.map(({ id }) =>
      stub<OeeRecord>({ assetId: id, availability: 90, performance: 80, quality: 100, oee: 72 }),
    );
    const assetRepo: Partial<AssetRepository> = {
      // Limited, so that reading the assets with `findAll` again fails the test.
      findAll: async () => machines.slice(0, DEFAULT_LIMIT),
      listAllByTenant: async (tenantId) => (tenantId === TENANT_ID ? machines : []),
    };
    const service = new OeeService(
      stub({ findSummary: async () => records }) /* oeeRepository */,
      stub(assetRepo),
      stub() /* downtimeRepository */,
      stub() /* productionRunRepository */,
      new TenantContext(TENANT_ID),
    );

    expect(await service.getBenchmark('assetType')).toEqual([
      { group: 'machine', avgOee: 72, avgAvailability: 90, avgPerformance: 80, avgQuality: 100, recordCount: 25 },
    ]);
  });
});
