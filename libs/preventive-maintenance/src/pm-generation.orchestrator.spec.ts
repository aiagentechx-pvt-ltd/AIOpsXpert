import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  EventBus,
  IntervalType,
  MaintenanceSchedule,
  PmCategory,
  PmExecutionLog,
  PmExecutionLogRepository,
  PmScheduleRepository,
  PmScheduleStatus,
  PublishEventInput,
  SparePartRepository,
  TenantConfig,
  TenantConfigRepository,
  UnitOfWork,
  WorkOrder,
  WorkOrderAsset,
  WorkOrderRepository,
  WorkOrderStatus,
} from '@aiopsxpert/domain';
import { PmGenerationOrchestrator, PmRecoveryEngine, PmScheduleEngine, RecurrenceEngine } from './index';

const NOW = new Date('2026-05-31T10:00:00Z');

describe('PmGenerationOrchestrator', () => {
  it('#141 TC2 PM rows stored in uuid columns get uuid ids: execution log of a missed PM that is skipped', async () => {
    const overdueByMoreThanTwoIntervals = {
      id: 'schedule_1',
      intervalType: IntervalType.Days,
      intervalValue: 7,
      rrule: 'FREQ=WEEKLY;BYDAY=MO',
      nextDueDate: new Date('2026-05-10T10:00:00Z'),
    } as MaintenanceSchedule;
    const saveLog = vi.fn();
    const recurrenceEngine = new RecurrenceEngine();
    const orchestrator = new PmGenerationOrchestrator(
      new PmScheduleEngine(recurrenceEngine),
      { findMissed: async () => [overdueByMoreThanTwoIntervals], save: vi.fn() } as unknown as PmScheduleRepository,
      { findByIdempotencyKey: async () => null, save: saveLog } as unknown as PmExecutionLogRepository,
      {} as WorkOrderRepository,
      { findByTenantId: async () => null } as unknown as TenantConfigRepository,
      {} as SparePartRepository,
      new PmRecoveryEngine(),
      recurrenceEngine,
      { runInTransaction: (work: () => Promise<void>) => work() } as unknown as UnitOfWork,
      { publish: vi.fn() },
    );

    await orchestrator.recoverMissedExecutions('tenant_a', NOW);

    const [savedLog] = saveLog.mock.calls[0];
    expect(savedLog.status).toBe('skipped');
    expect(isUuid(savedLog.id)).toBe(true);
  });
});

const DUE_SCHEDULE: MaintenanceSchedule = {
  id: 'schedule_1',
  tenantId: 'tenant_a',
  code: 'PM-0001',
  name: 'Lubricate conveyor bearings',
  category: PmCategory.Mechanical,
  assetId: 'asset_1',
  assetIds: ['asset_1', 'asset_2'],
  siteId: 'site_1',
  checklistTemplateId: 'checklist_1',
  intervalType: IntervalType.Days,
  intervalValue: 7,
  timezone: 'UTC',
  nextDueDate: new Date('2026-05-31T08:00:00Z'),
  dualTriggerMode: 'time_only',
  requiresLoto: false,
  requiresPermit: false,
  status: PmScheduleStatus.Active,
  autoCreateWorkOrder: true,
  isActive: true,
  version: 1,
};
const NEXT_PLANNED_TIME = new Date('2026-06-07T08:00:00Z');

/** Stand-ins that keep what is saved. Like a database they hand out copies, and one cycle has at most one entry. */
function pmStore(...dueSchedules: MaintenanceSchedule[]) {
  const schedules = new Map(dueSchedules.map((schedule) => [schedule.id, { ...schedule }]));
  const logs = new Map<string, PmExecutionLog>();
  const workOrders = new Map<string, WorkOrder>();
  const links: WorkOrderAsset[] = [];
  /** What happened, in order: the end of each unit of work and each event. */
  const steps: (string | PublishEventInput)[] = [];

  const keepLog = async (log: PmExecutionLog) => {
    const other = [...logs.values()].find((stored) => stored.idempotencyKey === log.idempotencyKey);
    if (other && other.id !== log.id) throw new Error('duplicate key');
    logs.set(log.id, { ...log });
    return log;
  };
  const saveLog = vi.fn(keepLog);
  const saveSchedule = vi.fn(async (schedule: MaintenanceSchedule) => {
    schedules.set(schedule.id, { ...schedule });
    return schedule;
  });
  const saveWorkOrder = vi.fn(async (workOrder: WorkOrder) => {
    workOrders.set(workOrder.id, { ...workOrder });
    return workOrder;
  });
  const recurrenceEngine = new RecurrenceEngine();
  const orchestrator = new PmGenerationOrchestrator(
    new PmScheduleEngine(recurrenceEngine),
    {
      findMissed: async (_tenantId: string, now: Date) =>
        [...schedules.values()]
          .filter((schedule) => schedule.nextDueDate && schedule.nextDueDate < now)
          .map((schedule) => ({ ...schedule })),
      save: saveSchedule,
    } as unknown as PmScheduleRepository,
    {
      findByIdempotencyKey: async (_tenantId: string, key: string) =>
        [...logs.values()].find((log) => log.idempotencyKey === key) ?? null,
      save: saveLog,
    } as unknown as PmExecutionLogRepository,
    {
      findById: async (_tenantId: string, id: string) => workOrders.get(id) ?? null,
      saveWorkOrder,
      listWorkOrderAssetsByWorkOrderId: async (_tenantId: string, id: string) => links.filter((link) => link.workOrderId === id),
      saveWorkOrderAsset: async (link: WorkOrderAsset) => {
        links.push(link);
        return link;
      },
    } as unknown as WorkOrderRepository,
    {
      findByTenantId: async () => ({ defaultTimezone: 'UTC', pmAutoApproval: true }) as TenantConfig,
    } as unknown as TenantConfigRepository,
    { findById: async () => null } as unknown as SparePartRepository,
    new PmRecoveryEngine(),
    recurrenceEngine,
    {
      runInTransaction: async (work: () => Promise<unknown>) => {
        const result = await work();
        steps.push('stored');
        return result;
      },
    } as unknown as UnitOfWork,
    {
      publish: async (event: PublishEventInput) => {
        steps.push(event);
      },
    } as unknown as EventBus,
  );

  return { orchestrator, schedules, logs, workOrders, links, steps, keepLog, saveLog, saveSchedule, saveWorkOrder };
}

describe('PmGenerationOrchestrator with due schedules', () => {
  beforeEach(() => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('#384 TC1 a due schedule gives one work order at its site and for its assets', async () => {
    const store = pmStore(DUE_SCHEDULE);

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

    const workOrders = [...store.workOrders.values()];
    expect(workOrders).toEqual([expect.objectContaining({ tenantId: 'tenant_a', siteId: 'site_1' })]);
    expect(store.links.map(({ tenantId, workOrderId, assetId }) => ({ tenantId, workOrderId, assetId }))).toEqual([
      { tenantId: 'tenant_a', workOrderId: workOrders[0].id, assetId: 'asset_1' },
      { tenantId: 'tenant_a', workOrderId: workOrders[0].id, assetId: 'asset_2' },
    ]);
    expect(store.schedules.get('schedule_1')?.nextDueDate).toEqual(NEXT_PLANNED_TIME);
  });

  it('#384 TC2 the new work order is announced once', async () => {
    const store = pmStore(DUE_SCHEDULE);

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
    await store.orchestrator.processDueSchedule('tenant_a', { ...DUE_SCHEDULE }, NOW);

    const [workOrder] = store.workOrders.values();
    expect(store.steps).toEqual([
      'stored',
      {
        tenantId: 'tenant_a',
        eventType: 'WorkOrderCreated',
        sourceSystem: 'mms-api',
        payload: { workOrderId: workOrder.id, type: 'maintenance', priority: 'medium' },
      },
      'stored',
    ]);
  });

  describe('#384 TC3 a failed cycle is tried again', () => {
    it('when its work order was not stored', async () => {
      const store = pmStore(DUE_SCHEDULE);
      store.saveWorkOrder.mockRejectedValueOnce(new Error('no connection'));
      await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
      const [failedLog] = store.logs.values();
      expect(failedLog).toMatchObject({ status: 'failed', failureReason: 'no connection' });

      await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

      const [workOrder] = store.workOrders.values();
      expect([...store.logs.values()]).toEqual([
        expect.objectContaining({ id: failedLog.id, status: 'generated', workOrderId: workOrder.id }),
      ]);
      expect(store.schedules.get('schedule_1')?.nextDueDate).toEqual(NEXT_PLANNED_TIME);
    });

    it('when its work order was stored and someone has started it', async () => {
      const store = pmStore(DUE_SCHEDULE);
      store.saveSchedule.mockRejectedValueOnce(new Error('no connection'));
      await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
      const [workOrder] = store.workOrders.values();
      store.workOrders.set(workOrder.id, { ...workOrder, status: WorkOrderStatus.InProgress });

      await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

      expect([...store.workOrders.values()]).toEqual([{ ...workOrder, status: WorkOrderStatus.InProgress }]);
      expect(store.links).toHaveLength(2);
      expect([...store.logs.values()]).toEqual([expect.objectContaining({ status: 'generated', workOrderId: workOrder.id })]);
    });
  });

  it('#384 TC3 a cycle whose entry was stored moves on, although its schedule and the failure could not be saved', async () => {
    const store = pmStore(DUE_SCHEDULE);
    store.saveSchedule.mockRejectedValueOnce(new Error('no connection'));
    store.saveLog.mockImplementationOnce(store.keepLog).mockRejectedValueOnce(new Error('no connection'));
    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
    expect([...store.logs.values()]).toEqual([expect.objectContaining({ status: 'generated' })]);

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

    expect(store.workOrders.size).toBe(1);
    expect(store.schedules.get('schedule_1')?.nextDueDate).toEqual(NEXT_PLANNED_TIME);
  });

  it('#384 TC3 a done cycle of a schedule without a next due date is left alone', async () => {
    const byOdometer = { ...DUE_SCHEDULE, intervalType: IntervalType.OdometerKm, intervalValue: 500, nextDueOdometer: 1200 };
    const store = pmStore(byOdometer);
    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
    store.saveSchedule.mockClear();

    await store.orchestrator.recoverMissedExecutions('tenant_a', new Date('2026-05-31T11:00:00Z'));

    expect(store.saveSchedule).not.toHaveBeenCalled();
    expect(store.workOrders.size).toBe(1);
  });

  it('#384 TC4 one failing schedule does not stop the others', async () => {
    const store = pmStore(DUE_SCHEDULE, { ...DUE_SCHEDULE, id: 'schedule_2' }, { ...DUE_SCHEDULE, id: 'schedule_3' });
    store.saveWorkOrder.mockRejectedValueOnce(new Error('no connection'));

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

    expect([...store.logs.values()].map(({ scheduleId, status }) => ({ scheduleId, status }))).toEqual([
      { scheduleId: 'schedule_1', status: 'failed' },
      { scheduleId: 'schedule_2', status: 'generated' },
      { scheduleId: 'schedule_3', status: 'generated' },
    ]);
    expect(store.workOrders.size).toBe(2);
    expect(process.stderr.write).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/"tenantId":"tenant_a","scheduleId":"schedule_1".*no connection/),
    );
  });

  it('#384 TC5 missing parts do not stop the work order', async () => {
    const store = pmStore({ ...DUE_SCHEDULE, requiredParts: [{ partId: 'part_1', quantity: 2 }] });

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

    expect([...store.workOrders.values()]).toEqual([expect.objectContaining({ status: WorkOrderStatus.Created })]);
    expect(store.steps).toContainEqual(expect.objectContaining({ eventType: 'PmLowStockAlert' }));
  });

  it('#384 TC6 a long missed schedule moves on once', async () => {
    // The database gives null, not undefined, for a schedule without an rrule.
    const longMissed = {
      ...DUE_SCHEDULE,
      rrule: null,
      nextDueDate: new Date('2026-05-10T08:00:00Z'),
    } as unknown as MaintenanceSchedule;
    const store = pmStore(longMissed);
    store.saveSchedule.mockRejectedValueOnce(new Error('no connection'));

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);
    expect([...store.logs.values()].map((log) => log.status)).toEqual(['skipped']);
    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

    expect([...store.logs.values()].map((log) => log.status)).toEqual(['skipped']);
    expect(store.schedules.get('schedule_1')?.nextDueDate).toEqual(NEXT_PLANNED_TIME);
    expect(store.workOrders.size).toBe(0);
  });

  it('#406 TC1 an 8-hour schedule gives a work order for each due time of a day', async () => {
    const store = pmStore({
      ...DUE_SCHEDULE,
      intervalType: IntervalType.Hours,
      intervalValue: 8,
      nextDueDate: new Date('2026-05-31T00:00:00Z'),
    });

    for (const run of ['2026-05-31T00:01:00Z', '2026-05-31T08:02:00Z', '2026-05-31T16:03:00Z']) {
      await store.orchestrator.recoverMissedExecutions('tenant_a', new Date(run));
    }

    expect(store.workOrders.size).toBe(3);
    expect([...store.logs.values()].map(({ status }) => status)).toEqual(['generated', 'generated', 'generated']);
  });

  it('#471 TC2 missed times are passed over', async () => {
    const run = new Date('2026-05-31T23:10:00Z');
    const store = pmStore({
      ...DUE_SCHEDULE,
      intervalType: IntervalType.Hours,
      intervalValue: 8,
      nextDueDate: new Date('2026-05-31T06:00:00Z'),
    });

    await store.orchestrator.recoverMissedExecutions('tenant_a', run);
    await store.orchestrator.recoverMissedExecutions('tenant_a', run);

    expect(store.workOrders.size).toBe(1);
    expect(store.schedules.get('schedule_1')).toMatchObject({
      nextDueDate: new Date('2026-06-01T06:00:00Z'),
      lastExecutedDate: run,
    });
  });

  it.each([{ rrule: undefined }, { rrule: 'FREQ=WEEKLY' }])(
    '#471 TC4 a skipped cycle does not move the plan: rule $rrule',
    async ({ rrule }) => {
      // A Sunday, three weeks before the run.
      const store = pmStore({ ...DUE_SCHEDULE, rrule, nextDueDate: new Date('2026-05-10T06:00:00Z') });

      await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

      expect([...store.logs.values()].map((log) => log.status)).toEqual(['skipped']);
      expect(store.schedules.get('schedule_1')?.nextDueDate).toEqual(new Date('2026-06-07T06:00:00Z'));
    },
  );

  it('#406 TC2 one due time gives one work order, also when it is processed again', async () => {
    const store = pmStore(DUE_SCHEDULE);

    await store.orchestrator.processDueSchedule('tenant_a', { ...DUE_SCHEDULE }, NOW);
    await store.orchestrator.processDueSchedule('tenant_a', { ...DUE_SCHEDULE }, new Date('2026-05-31T11:00:00Z'));

    expect(store.workOrders.size).toBe(1);
    expect(store.logs.size).toBe(1);
  });

  it('#406 TC3 a skipped cycle is stored under its due time', async () => {
    const store = pmStore({ ...DUE_SCHEDULE, nextDueDate: new Date('2026-05-11T20:15:00Z') });

    await store.orchestrator.recoverMissedExecutions('tenant_a', NOW);

    expect([...store.logs.values()]).toEqual([
      expect.objectContaining({ status: 'skipped', idempotencyKey: 'pm-skip:tenant_a:schedule_1:2026-05-11T20:15Z' }),
    ]);
  });
});
