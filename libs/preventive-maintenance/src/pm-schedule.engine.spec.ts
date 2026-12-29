import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import { IntervalType, MaintenanceSchedule, PmCategory, PmScheduleStatus, TenantConfig } from '@aiopsxpert/domain';
import { PmScheduleEngine, RecurrenceEngine } from './index';

const NOW = new Date('2026-05-10T10:00:00Z');
const TENANT_CONFIG = { defaultTimezone: 'UTC', pmAutoApproval: true } as TenantConfig;

const KOLKATA_CONFIG = { ...TENANT_CONFIG, defaultTimezone: 'Asia/Kolkata' };

const DUE_SCHEDULE: MaintenanceSchedule = {
  id: 'schedule_1',
  tenantId: 'tenant_a',
  code: 'PM-0001',
  name: 'Lubricate conveyor bearings',
  category: PmCategory.Mechanical,
  assetId: 'asset_1',
  siteId: 'site_1',
  checklistTemplateId: 'checklist_1',
  intervalType: IntervalType.Days,
  intervalValue: 30,
  timezone: 'UTC',
  nextDueDate: NOW,
  dualTriggerMode: 'time_only',
  requiresLoto: false,
  requiresPermit: false,
  status: PmScheduleStatus.Active,
  autoCreateWorkOrder: true,
  isActive: true,
  version: 1,
};

/** Runs the check with the process in the given time zone, as on a server that is set to it. */
function inTimeZone(timeZone: string, check: () => void): void {
  const before = process.env.TZ;
  process.env.TZ = timeZone;
  try {
    check();
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
}

describe('PmScheduleEngine', () => {
  const engine = new PmScheduleEngine(new RecurrenceEngine());

  it('#141 TC1 a scheduled PM work order gets a uuid id', () => {
    const { workOrder } = engine.prepareGeneration(DUE_SCHEDULE, TENANT_CONFIG, NOW);

    expect(isUuid(workOrder?.id)).toBe(true);
  });

  it('#141 TC1 a scheduled PM work order gets a uuid id when a user generates it', () => {
    const workOrder = engine.createWorkOrderFromSchedule(DUE_SCHEDULE, 'tenant_a', 'user_1');

    expect(isUuid(workOrder.id)).toBe(true);
  });

  it('#141 TC2 PM rows stored in uuid columns get uuid ids: execution log linked to its work order', () => {
    const { log, workOrder } = engine.prepareGeneration(DUE_SCHEDULE, TENANT_CONFIG, NOW);

    expect(isUuid(log.id)).toBe(true);
    expect(log.workOrderId).toBe(workOrder?.id);
  });

  it.each([
    { stored: 'more assets', assetIds: ['asset_2', 'asset_1'], expected: ['asset_1', 'asset_2'] },
    { stored: 'no list', assetIds: undefined, expected: ['asset_1'] },
  ])('#384 TC1 gives each asset of a schedule with $stored once', ({ assetIds, expected }) => {
    expect(engine.assetIdsOf({ ...DUE_SCHEDULE, assetIds })).toEqual(expected);
  });

  it.each([
    { timeZone: 'UTC', minutesBehindUtc: 0 },
    { timeZone: 'Asia/Kolkata', minutesBehindUtc: -330 },
  ])('#406 TC3 the keys name the due time in UTC, whatever the time zone: $timeZone', ({ timeZone, minutesBehindUtc }) => {
    inTimeZone(timeZone, () => {
      // Already the next day in Kolkata.
      const dueAt = new Date('2026-05-10T20:15:30Z');
      expect(dueAt.getTimezoneOffset()).toBe(minutesBehindUtc);

      const { log } = engine.prepareGeneration({ ...DUE_SCHEDULE, nextDueDate: dueAt }, KOLKATA_CONFIG, NOW);

      expect(log.idempotencyKey).toBe('pm-cycle:tenant_a:schedule_1:2026-05-10T20:15Z');
      expect(engine.generateSkipKey('tenant_a', 'schedule_1', dueAt)).toBe('pm-skip:tenant_a:schedule_1:2026-05-10T20:15Z');
    });
  });
});
