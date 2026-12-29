import {
  Asset,
  AssetRepository,
  AssetType,
  DowntimeRecord,
  DowntimeRepository,
  OeeRecord,
  OeeRepository,
  ProductionRun,
  StandardEventType,
} from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';
import { Logger } from '@nestjs/common';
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

/** What the machines did yesterday, and the records of the days before, newest first. */
interface MachineDays {
  plannedMinutes?: number;
  pieces?: number;
  earlierRecords?: OeeRecord[];
}

/** A daily run over machines that need a minute for each piece. Unless told otherwise, 480 minutes were planned for each. */
function dailyRunOver(
  machineIds: string[],
  downtimeOfFirstMachine: DowntimeRecord[] = [],
  { plannedMinutes = 480, pieces = 400, earlierRecords = [] }: MachineDays = {},
) {
  const machines = machineIds.map((id) =>
    stub<Asset>({ id, tenantId: TENANT_ID, siteId: 'site-1', assetType: AssetType.Machine }),
  );
  const productionRuns = machineIds.map((assetId) =>
    stub<ProductionRun>({
      assetId,
      plannedProductionTimeMinutes: plannedMinutes,
      idealCycleTimeSeconds: 60,
      totalPiecesProduced: pieces,
      goodPiecesProduced: pieces,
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
  const publish = vi.fn<EventBus['publish']>();
  const oeeRepo: Partial<OeeRepository> = {
    save: saveRecord,
    listByAsset: async (_assetId, _tenantId, limit) =>
      [...saveRecord.mock.calls.map(([record]) => record), ...earlierRecords].slice(0, limit),
  };
  const service = new OeeCronService(
    stub(oeeRepo),
    stub(assetRepo),
    stub({ findByAssetId: findDowntime }) /* downtimeRepository */,
    stub({ listBySiteAndDate: async () => productionRuns }) /* productionRunRepository */,
    stub({ findAll: async () => [stub({ tenantId: TENANT_ID })] }) /* tenantConfigRepo */,
    stub({ publish }) /* eventBus */,
    stub() /* lockService */,
    stub() /* metrics */,
  );
  return { service, findDowntime, saveRecord, publish };
}

describe('OeeCronService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(RUN_AT);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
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

  /** The record of an earlier day. Its OEE is what the rule reads, so the other figures are left out. */
  function earlierDay(oee: number, plannedProductionTime = 480): OeeRecord {
    return stub<OeeRecord>({ oee, plannedProductionTime });
  }

  it('#477 TC1 a day with an OEE of 0 is a low day', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);
    const { service, saveRecord } = dailyRunOver(['machine-1'], [downtime(480)]);

    await service.runOnce();

    expect(saveRecord).toHaveBeenCalledWith(expect.objectContaining({ oee: 0 }));
    expect(warn).toHaveBeenCalledWith('Critically low OEE detected for Asset machine-1: 0.00%');
  });

  it.each([
    { days: '40, 0 and 30', earlierRecords: [earlierDay(0), earlierDay(40)] },
    {
      days: '40, 0, one without planned production, and 30',
      earlierRecords: [earlierDay(0, 0), earlierDay(0), earlierDay(40)],
    },
  ])('#477 TC2 three low days with a 0 among them lead to one review: $days', async ({ earlierRecords }) => {
    const { service, publish } = dailyRunOver(['machine-1'], [], { pieces: 144, earlierRecords });

    await service.runOnce();

    expect(publish).toHaveBeenCalledOnce();
    const [event] = publish.mock.calls[0];
    expect(event).toMatchObject({
      tenantId: TENANT_ID,
      eventType: StandardEventType.OeeThresholdBreached,
      payload: { assetId: 'machine-1', latestOee: 30, averageOee: expect.closeTo(70 / 3) },
    });
  });

  it.each([
    { reason: 'only two low days', earlierRecords: [earlierDay(0), earlierDay(0, 0)] },
    { reason: 'a good day among the three', earlierRecords: [earlierDay(0), earlierDay(60), earlierDay(0)] },
  ])('#477 TC2 no review for $reason', async ({ earlierRecords }) => {
    const { service, saveRecord, publish } = dailyRunOver(['machine-1'], [], { pieces: 144, earlierRecords });

    await service.runOnce();

    expect(saveRecord).toHaveBeenCalledWith(expect.objectContaining({ oee: 30 }));
    expect(publish).not.toHaveBeenCalled();
  });

  it('#477 TC3 a day without planned production is not low', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);
    const { service, saveRecord } = dailyRunOver(['machine-1'], [], { plannedMinutes: 0, pieces: 0 });

    await service.runOnce();

    expect(saveRecord).toHaveBeenCalledWith(expect.objectContaining({ oee: 0, plannedProductionTime: 0 }));
    expect(warn).not.toHaveBeenCalled();
  });
});
