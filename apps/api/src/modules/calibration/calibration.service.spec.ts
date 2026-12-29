import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalibrationIntervalType, CalibrationSchedule } from '@aiopsxpert/domain';
import { UpdateCalibrationScheduleDto } from '@aiopsxpert/api-contracts';
import { CalibrationService } from './calibration.service';

const { Days, UsageHours } = CalibrationIntervalType;

/** No calculation from the dates below gives this date, so a test sees when it was replaced. */
const STORED_DUE_DATE = new Date('2027-03-03T03:03:03Z');

const YEARLY_SCHEDULE: CalibrationSchedule = {
  id: 'schedule-1',
  tenantId: 'tenant-a',
  assetId: 'asset-7',
  intervalType: Days,
  intervalValue: 365,
  lastCalibrationDate: new Date('2026-06-01T00:00:00Z'),
  nextDueDate: STORED_DUE_DATE,
  standardReference: 'ISO 17025',
  autoCreateWorkOrder: true,
  responsibleRole: 'mechanic',
  isActive: true,
  version: 1,
};

describe('CalibrationService', () => {
  // A test double has only what the path under test uses; T comes from the parameter it is passed to, or is written out.
  function stub<T>(implemented: Partial<NoInfer<T>> = {}): T {
    return implemented as T;
  }

  /** Returns the schedule as it was saved after the change. */
  async function savedAfterUpdate(stored: CalibrationSchedule, change: UpdateCalibrationScheduleDto) {
    const save = vi.fn(async (schedule: CalibrationSchedule) => schedule);
    const service = new CalibrationService(
      stub({ findById: async () => ({ ...stored }), save }),
      stub() /* recordRepo */,
      stub() /* certificateRepo */,
      stub() /* assetRepo */,
      stub() /* tenantConfigRepo */,
    );
    await service.updateSchedule('tenant-a', 'schedule-1', change);
    expect(save).toHaveBeenCalledTimes(1);
    return save.mock.calls[0][0];
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-06-15T00:00:00Z');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('#356 TC1 a new interval counts from the last calibration', async () => {
    const saved = await savedAfterUpdate(YEARLY_SCHEDULE, { intervalValue: 90 });

    expect(saved).toMatchObject({ intervalValue: 90, nextDueDate: new Date('2026-08-30T00:00:00Z') });
  });

  it('#356 TC1 an interval that changes from usage hours to days counts from the last calibration', async () => {
    const byUsage = { ...YEARLY_SCHEDULE, intervalType: UsageHours, intervalValue: 90 };

    const saved = await savedAfterUpdate(byUsage, { intervalType: Days });

    expect(saved).toMatchObject({ intervalType: Days, nextDueDate: new Date('2026-08-30T00:00:00Z') });
  });

  it('#356 TC2 without a calibration a new interval counts from today', async () => {
    const saved = await savedAfterUpdate({ ...YEARLY_SCHEDULE, lastCalibrationDate: undefined }, { intervalValue: 90 });

    expect(saved.nextDueDate).toEqual(new Date('2026-09-13T00:00:00Z'));
  });

  it.each([
    { change: 'another role', dto: { responsibleRole: 'supervisor' } },
    { change: 'the same interval', dto: { intervalType: Days, intervalValue: 365 } },
    { change: 'an interval by usage hours', dto: { intervalType: UsageHours, intervalValue: 500 } },
  ])('#356 TC3 any other change keeps the due date: $change', async ({ dto }) => {
    const saved = await savedAfterUpdate(YEARLY_SCHEDULE, dto);

    expect(saved).toMatchObject({ ...dto, nextDueDate: STORED_DUE_DATE });
  });
});
