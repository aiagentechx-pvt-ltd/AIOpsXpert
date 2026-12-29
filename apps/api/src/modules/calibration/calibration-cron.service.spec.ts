import { Asset, CalibrationIntervalType, CalibrationSchedule, CalibrationScheduleRepository } from '@aiopsxpert/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalibrationCronService } from './calibration-cron.service';

const TENANT_ID = 'tenant-a';
const DUE_DATE = new Date('2026-12-01T00:00:00.000Z');
const NEXT_DUE_DATE = new Date('2026-12-31T00:00:00.000Z');

// A test double has only what the path under test uses; T comes from the parameter it is passed to.
function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
  return implemented as T;
}

function dueSchedule(id: string): CalibrationSchedule {
  return {
    id,
    tenantId: TENANT_ID,
    assetId: `asset-of-${id}`,
    intervalType: CalibrationIntervalType.Days,
    intervalValue: 30,
    nextDueDate: DUE_DATE,
    standardReference: `standard-of-${id}`,
    autoCreateWorkOrder: true,
    responsibleRole: 'technician',
    isActive: true,
    version: 1,
  };
}

describe('CalibrationCronService', () => {
  const createWorkOrder = vi.fn();
  const saveAsset = vi.fn();
  let storedSchedules: CalibrationSchedule[];
  let service: CalibrationCronService;

  beforeEach(() => {
    createWorkOrder.mockReset();
    saveAsset.mockReset();
    storedSchedules = [dueSchedule('schedule-1')];

    const scheduleRepo: Partial<CalibrationScheduleRepository> = {
      // Every read gives new objects, dates included, as a database does.
      findDue: async () => structuredClone(storedSchedules),
      markWorkOrderCreated: async (tenantId, id, dueDate) => {
        const marked = storedSchedules.find((schedule) => schedule.tenantId === tenantId && schedule.id === id);
        if (marked) marked.lastWorkOrderDueDate = dueDate;
      },
    };
    service = new CalibrationCronService(
      stub() /* tenantConfigRepo */,
      stub(scheduleRepo),
      stub({ findById: async () => stub<Asset>({ siteId: 'site-1' }), save: saveAsset }) /* assetRepo */,
      stub({ registerRequestByContextId: vi.fn(), resolve: vi.fn().mockResolvedValue({ createWorkOrder }) }),
      stub() /* lockService */,
      stub() /* eventBus */,
      stub() /* metrics */,
      stub() /* maintenanceQueue */,
    );
  });

  async function runOnDays(dayCount: number): Promise<void> {
    for (let day = 0; day < dayCount; day++) {
      await service.runOnceForTenant(TENANT_ID);
    }
  }

  /** The assets that got a work order, one entry for each work order that was asked for. */
  function requestedAssetIds(): string[] {
    return createWorkOrder.mock.calls.flatMap(([request]) => request.assetIds);
  }

  it('#416 TC1 one work order per due date', async () => {
    await runOnDays(3);

    expect(requestedAssetIds()).toEqual(['asset-of-schedule-1']);
  });

  it('#416 TC2 the next due date gives a new one', async () => {
    await runOnDays(2);
    storedSchedules[0].nextDueDate = NEXT_DUE_DATE;
    await runOnDays(2);

    expect(requestedAssetIds()).toEqual(['asset-of-schedule-1', 'asset-of-schedule-1']);
  });

  it('#416 TC3 a failed work order is tried again', async () => {
    storedSchedules.push(dueSchedule('schedule-2'));
    createWorkOrder.mockRejectedValueOnce(new Error('the work order cannot be stored'));

    await runOnDays(3);

    expect(requestedAssetIds()).toEqual(['asset-of-schedule-1', 'asset-of-schedule-2', 'asset-of-schedule-1']);
  });

  it('#416 TC3 an asset that cannot be saved gives no second work order', async () => {
    saveAsset.mockRejectedValue(new Error('the asset cannot be stored'));

    await runOnDays(2);

    expect(requestedAssetIds()).toEqual(['asset-of-schedule-1']);
  });
});
