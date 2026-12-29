import {
  Asset,
  AssetRepository,
  AssetType,
  DowntimeRecord,
  DowntimeRepository,
  OeeRecord,
  ProductionRun,
} from '@aiopsxpert/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OeeCronService } from './oee-cron.service';

const TENANT_ID = 'tenant-a';
/** What `findAll` returns when no limit is given. */
const DEFAULT_LIMIT = 20;

// A test double has only what the path under test uses; T comes from the parameter it is passed to.
function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
  return implemented as T;
}

// The run works with local days, so these are local dates. It starts on 16 June and covers the 15th.
const RUN_AT = new Date(2026, 5, 16, 0, 0);
const YESTERDAY_START = new Date(2026, 5, 15, 0, 0);
const YESTERDAY_MORNING = new Date(2026, 5, 15, 8, 0);

function downtime(minutes: number, overrides: Partial<DowntimeRecord> = {}): DowntimeRecord {
  return stub<DowntimeRecord>({
    startedAt: YESTERDAY_MORNING,
    durationMinutes: minutes,
    isPlanned: false,
    ...overrides,
  });
}

/** A daily run over machines that were each planned for 480 minutes yesterday. */
function dailyRunOver(machineIds: string[], downtimeOfFirstMachine: DowntimeRecord[] = []) {
  const machines = machineIds.map((id) =>
    stub<Asset>({ id, tenantId: TENANT_ID, siteId: 'site-1', assetType: AssetType.Machine }),
  );
  const productionRuns = machineIds.map((assetId) =>
    stub<ProductionRun>({
      assetId,
      plannedProductionTimeMinutes: 480,
      idealCycleTimeSeconds: 60,
      totalPiecesProduced: 400,
      goodPiecesProduced: 400,
    }),
  );
  const assetRepo: Partial<AssetRepository> = {
    // Limited, so that reading the machines with `findAll` again fails the test.
    findAll: async () => machines.slice(0, DEFAULT_LIMIT),
    listAllByTenant: async (tenantId) => (tenantId === TENANT_ID ? machines : []),
  };
  const findDowntime = vi.fn<DowntimeRepository['findByAssetId']>(async (tenantId, assetId) =>
    tenantId === TENANT_ID && assetId === machineIds[0] ? downtimeOfFirstMachine : [],
  );
  const saveRecord = vi.fn(async (record: OeeRecord) => record);
  const service = new OeeCronService(
    stub({ save: saveRecord }) /* oeeRepository */,
    stub(assetRepo),
    stub({ findByAssetId: findDowntime }) /* downtimeRepository */,
    stub({ listBySiteAndDate: async () => productionRuns }) /* productionRunRepository */,
    stub({ findAll: async () => [stub({ tenantId: TENANT_ID })] }) /* tenantConfigRepo */,
    stub() /* eventBus */,
    stub() /* lockService */,
    stub() /* metrics */,
  );
  return { service, findDowntime, saveRecord };
}

describe('OeeCronService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(RUN_AT);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('#359 TC1 every machine gets a record', async () => {
    const machineIds = Array.from({ length: 25 }, (_, index) => `machine-${index}`);
    const { service, saveRecord } = dailyRunOver(machineIds);

    await service.runOnce();

    expect(saveRecord.mock.calls.map(([record]) => record.assetId)).toEqual(machineIds);
  });

  it('#359 TC2 unplanned downtime lowers the availability', async () => {
    const { service, saveRecord } = dailyRunOver(
      ['machine-1'],
      [
        downtime(20, { startedAt: YESTERDAY_START }),
        downtime(40),
        downtime(100, { isPlanned: true }),
        downtime(100, { startedAt: new Date(2026, 5, 14, 23, 59) }),
        downtime(100, { startedAt: RUN_AT }),
      ],
    );

    await service.runOnce();

    expect(saveRecord).toHaveBeenCalledOnce();
    expect(saveRecord).toHaveBeenCalledWith(expect.objectContaining({ availability: 87.5, actualRunTime: 420, oee: 83.33 }));
  });

  it('#359 TC3 the downtime is read for the right tenant and asset', async () => {
    const { service, findDowntime } = dailyRunOver(['machine-1', 'machine-2']);

    await service.runOnce();

    expect(findDowntime.mock.calls).toEqual([
      [TENANT_ID, 'machine-1'],
      [TENANT_ID, 'machine-2'],
    ]);
  });
});
