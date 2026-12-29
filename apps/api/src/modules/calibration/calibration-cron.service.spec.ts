import {
  Asset,
  AssetRepository,
  CalibrationIntervalType,
  CalibrationResult,
  CalibrationSchedule,
  CalibrationScheduleRepository,
} from '@aiopsxpert/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalibrationCronService } from './calibration-cron.service';
import { CalibrationService } from './calibration.service';

const TENANT_ID = 'tenant-a';
// Long ago, so that the date after a recorded calibration is due as well.
const DUE_DATE = new Date('2025-01-01T00:00:00.000Z');
const CALIBRATED_AT = '2025-01-02T00:00:00.000Z';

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
  let calibrationService: CalibrationService;

  beforeEach(() => {
    createWorkOrder.mockReset();
    saveAsset.mockReset();
    storedSchedules = [dueSchedule('schedule-1')];

    const scheduleRepo: Partial<CalibrationScheduleRepository> = {
      // Every read gives new objects, dates included, as a database does.
      findDue: async () => structuredClone(storedSchedules),
      findById: async (_tenantId, id) => structuredClone(storedSchedules.find((schedule) => schedule.id === id)) ?? null,
      save: async (saved) => {
        const stored = storedSchedules.find((schedule) => schedule.id === saved.id);
        if (stored) stored.nextDueDate = saved.nextDueDate;
        return saved;
      },
      markWorkOrderCreated: async (tenantId, id, dueDate) => {
        const marked = storedSchedules.find((schedule) => schedule.tenantId === tenantId && schedule.id === id);
        if (marked) marked.lastWorkOrderDueDate = dueDate;
      },
    };
    const assetRepo: Partial<AssetRepository> = {
      findById: async () => stub<Asset>({ siteId: 'site-1' }),
      save: saveAsset,
    };
    service = new CalibrationCronService(
      stub() /* tenantConfigRepo */,
      stub(scheduleRepo),
      stub(assetRepo),
      stub({ registerRequestByContextId: vi.fn(), resolve: vi.fn().mockResolvedValue({ createWorkOrder }) }),
      stub() /* lockService */,
      stub() /* eventBus */,
      stub() /* metrics */,
      stub() /* maintenanceQueue */,
    );
    calibrationService = new CalibrationService(
      stub(scheduleRepo),
      stub({ save: async (record) => record }) /* recordRepo */,
      stub() /* certificateRepo */,
      stub(assetRepo),
      stub() /* tenantConfigRepo */,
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
    await calibrationService.recordCalibration(TENANT_ID, {
      assetId: 'asset-of-schedule-1',
      scheduleId: 'schedule-1',
      calibratedBy: 'technician-1',
      calibratedAt: CALIBRATED_AT,
      result: CalibrationResult.Pass,
      referenceStandard: 'reference-weight',
    });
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
