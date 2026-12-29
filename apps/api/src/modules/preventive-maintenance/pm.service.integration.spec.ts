import { ConflictException, Logger } from '@nestjs/common';
import { PmScheduleEngine, RecurrenceEngine } from '@aiopsxpert/preventive-maintenance';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validate as isUuid } from 'uuid';
import { PmService } from './pm.service';
import {
  MaintenanceSchedule,
  WorkOrderType,
  WorkOrderStatus,
  IntervalType,
  PmCategory,
  PmExecutionLog,
  ValidationError,
} from '@aiopsxpert/domain';
import dayjs from 'dayjs';

describe('PmService (Integration)', () => {
  let service: PmService;

  // Mocks
  const pmRepo = {
    findAllActive: vi.fn(),
    findMissed: vi.fn(),
    findUpcoming: vi.fn(),
    findDueSchedules: vi.fn(),
    save: vi.fn(),
    generateNextCode: vi.fn(),
  };
  const logRepo = {
    findInDateRange: vi.fn(),
    save: vi.fn(),
    findByIdempotencyKey: vi.fn(),
    findByScheduleId: vi.fn(),
  };
  const woRepo = {
    listWorkOrders: vi.fn(),
    saveWorkOrder: vi.fn(),
    saveWorkOrderAsset: vi.fn(),
  };
  const tenantConfigRepo = {
    findByTenantId: vi.fn(),
  };
  const calendarRepo = {
    findCalendarByTenant: vi.fn(),
    findHolidaysByCalendar: vi.fn(),
  };
  const shutdownRepo = {
    findActiveBySite: vi.fn(),
    findAll: vi.fn(),
    save: vi.fn(),
  };
  const categoryRepo = {
    findAll: vi.fn(),
  };
  const orchestrator = {
    processDueSchedule: vi.fn(),
  };
  const engine = {
    evaluateMeterDue: vi.fn(),
    prepareGeneration: vi.fn(),
    createWorkOrderFromSchedule: vi.fn(),
    assetIdsOf: vi.fn(),
  };
  const recurrenceEngine = {
    forecast: vi.fn(),
    calculateNextDueDate: vi.fn(),
  };
  const meterRepo = {
    save: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PmService(
      pmRepo as any,
      woRepo as any,
      {} as any, // AssetRepo
      engine as any,
      meterRepo as any,
      tenantConfigRepo as any,
      logRepo as any,
      shutdownRepo as any,
      categoryRepo as any,
      calendarRepo as any,
      orchestrator as any,
      recurrenceEngine as any,
      {} as any, // lifecycleEngine
      {} as any, // numberingEngine
      { tenantId: 't1' } as any,
    );
  });

  describe('getMetrics', () => {
    it('should calculate compliance and completion time correctly', async () => {
      pmRepo.findAllActive.mockResolvedValue([{}, {}]);
      pmRepo.findMissed.mockResolvedValue([{}]);
      logRepo.findInDateRange.mockResolvedValue([
        { status: 'generated' },
        { status: 'generated' },
        { status: 'skipped' },
        { status: 'failed' },
      ]);
      woRepo.listWorkOrders.mockResolvedValue([
        {
          type: WorkOrderType.Maintenance,
          status: WorkOrderStatus.Completed,
          createdAt: dayjs().subtract(2, 'hour').toDate(),
          completedAt: new Date(),
        },
      ]);
      recurrenceEngine.forecast.mockReturnValue([new Date()]);

      const metrics = await service.getMetrics();

      expect(metrics.totalActiveSchedules).toBe(2);
      expect(metrics.overdueCount).toBe(1);
      expect(metrics.complianceRate).toBe(50); // 2 generated / 4 total logs
      expect(metrics.avgCompletionTimeHours).toBe(2);
    });
  });

  describe('skipSchedule', () => {
    it('should update schedule to next cycle and save skipped log', async () => {
      const schedule = { id: 's1', nextDueDate: new Date() };
      service.getScheduleById = vi.fn().mockResolvedValue(schedule);
      engine.prepareGeneration.mockReturnValue({
        log: { id: 'l1' },
        nextDueDate: dayjs().add(7, 'day').toDate(),
      });
      tenantConfigRepo.findByTenantId.mockResolvedValue({ defaultTimezone: 'UTC' });

      await service.skipSchedule('s1', 'Vacation', 'user1');

      expect(logRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'skipped',
          skipReason: 'Vacation',
        }),
      );
      expect(pmRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          nextDueDate: expect.any(Date),
        }),
      );
    });

    describe('#407 when an earlier run may have left an entry for the cycle', () => {
      const DUE = new Date('2026-12-01T06:00:00.000Z');
      const SCHEDULE = {
        id: 's1',
        tenantId: 't1',
        name: 'Lubricate',
        intervalType: IntervalType.Days,
        intervalValue: 30,
        nextDueDate: DUE,
        autoCreateWorkOrder: true,
      };
      const realEngine = new PmScheduleEngine(new RecurrenceEngine());
      const KEY = realEngine.generateIdempotencyKey('t1', 's1', DUE);

      /** Stores the entry that a run left for the cycle that is due, or none. */
      function storeEntry(entry: Partial<PmExecutionLog> | null) {
        logRepo.findByIdempotencyKey.mockImplementation(async (tenantId, key) =>
          tenantId === 't1' && key === KEY ? entry : null,
        );
      }

      beforeEach(() => {
        engine.prepareGeneration.mockImplementation(realEngine.prepareGeneration.bind(realEngine));
        logRepo.save.mockImplementation(async (log) => log);
        tenantConfigRepo.findByTenantId.mockResolvedValue({ defaultTimezone: 'UTC' });
        service.getScheduleById = vi.fn().mockResolvedValue({ ...SCHEDULE });
      });

      it('#407 TC1 a failed cycle can be skipped', async () => {
        storeEntry({ id: 'failed-entry', status: 'failed', failureReason: 'no connection', workOrderId: 'wo-1' });

        const skipped = await service.skipSchedule('s1', 'Vacation', 'user1');

        expect(logRepo.save).toHaveBeenCalledExactlyOnceWith(skipped);
        expect(skipped).toMatchObject({
          id: 'failed-entry',
          idempotencyKey: KEY,
          status: 'skipped',
          skipReason: 'Vacation',
          failureReason: 'no connection',
          generatedBy: 'user1',
          workOrderId: 'wo-1',
        });
        const [savedSchedule] = pmRepo.save.mock.calls[0];
        expect(savedSchedule.nextDueDate.getTime()).toBeGreaterThan(Date.now());
      });

      it.each([{ status: 'generated' }, { status: 'skipped' }] as const)(
        '#407 TC2 a finished cycle is not skipped: $status',
        async ({ status }) => {
          storeEntry({ id: 'finished-entry', status });

          const refused = service.skipSchedule('s1', 'Vacation', 'user1');

          await expect(refused).rejects.toThrow(
            new ConflictException(`The cycle of PM schedule s1 due at ${DUE.toISOString()} is already ${status}`),
          );
          expect(logRepo.save).not.toHaveBeenCalled();
          expect(pmRepo.save).not.toHaveBeenCalled();
        },
      );

      it('#407 TC3 a cycle without an entry is skipped', async () => {
        storeEntry(null);

        const skipped = await service.skipSchedule('s1', 'Vacation', 'user1');

        expect(logRepo.save).toHaveBeenCalledExactlyOnceWith(skipped);
        expect(skipped).toMatchObject({ idempotencyKey: KEY, status: 'skipped', skipReason: 'Vacation' });
        expect(isUuid(skipped.id)).toBe(true);
        // Skipping creates no work order.
        expect(skipped.workOrderId).toBeUndefined();
        expect(pmRepo.save).toHaveBeenCalledOnce();
      });
    });
  });

  describe('createSchedule', () => {
    const REQUEST = {
      name: 'Lubricate conveyor bearings',
      category: PmCategory.Mechanical,
      assetId: 'asset_1',
      siteId: 'site_1',
      checklistTemplateId: 'checklist_1',
      intervalType: IntervalType.Days,
      intervalValue: 30,
    };

    /** Creates the schedule and checks that its first due date is worked out in the time zone that is stored. */
    async function savedScheduleFor(request: Partial<MaintenanceSchedule>): Promise<MaintenanceSchedule> {
      await service.createSchedule({ ...REQUEST, ...request } as MaintenanceSchedule);

      const [savedSchedule] = pmRepo.save.mock.calls[0];
      expect(recurrenceEngine.calculateNextDueDate.mock.calls[0][2]).toBe(savedSchedule.timezone);
      return savedSchedule;
    }

    beforeEach(() => {
      pmRepo.generateNextCode.mockResolvedValue('PM-0007');
      tenantConfigRepo.findByTenantId.mockResolvedValue({ defaultTimezone: 'Asia/Kolkata' });
    });

    it.each([{ timezone: undefined }, { timezone: '' }])(
      "#415 TC1 a schedule gets the tenant's time zone: request with $timezone",
      async (request) => {
        expect(await savedScheduleFor(request)).toMatchObject({ timezone: 'Asia/Kolkata', code: 'PM-0007' });
      },
    );

    it('#415 TC2 a tenant without settings gets a code and UTC', async () => {
      tenantConfigRepo.findByTenantId.mockResolvedValue(null);

      expect(await savedScheduleFor({})).toMatchObject({ timezone: 'UTC', code: 'PM-0007' });
    });

    it('#415 a schedule keeps the code of the request', async () => {
      expect(await savedScheduleFor({ code: 'LUB-1' })).toMatchObject({ code: 'LUB-1' });
    });

    it('#415 TC3 the time zone of the request is stored', async () => {
      expect(await savedScheduleFor({ timezone: 'Europe/Berlin' })).toMatchObject({ timezone: 'Europe/Berlin' });
    });

    it('#415 TC3 a time zone that does not exist is refused', async () => {
      const refused = service.createSchedule({ ...REQUEST, timezone: 'Mars/Base' } as MaintenanceSchedule);

      await expect(refused).rejects.toThrow(new ValidationError('Mars/Base is not a time zone'));
      expect(pmRepo.generateNextCode).not.toHaveBeenCalled();
      expect(pmRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('#141 TC2 PM rows stored in uuid columns get uuid ids', () => {
    it('a new schedule', async () => {
      await service.createSchedule({ code: 'PM-0001', name: 'Lubricate conveyor bearings' } as MaintenanceSchedule);

      const [savedSchedule] = pmRepo.save.mock.calls[0];
      expect(isUuid(savedSchedule.id)).toBe(true);
    });

    it('a meter reading', async () => {
      pmRepo.findAllActive.mockResolvedValue([]);
      engine.evaluateMeterDue.mockReturnValue([]);

      await service.recordMeterReading('asset_1', 1200, IntervalType.RuntimeHours, 'user_1');

      const [savedReading] = meterRepo.save.mock.calls[0];
      expect(isUuid(savedReading.id)).toBe(true);
    });

    it('a shutdown window', async () => {
      await service.createShutdownWindow({ siteId: 'site_1', name: 'Annual shutdown' });

      const [savedWindow] = shutdownRepo.save.mock.calls[0];
      expect(isUuid(savedWindow.id)).toBe(true);
    });
  });

  it('#384 TC7 a work order made by hand has its site and assets', async () => {
    const schedule = { id: 's1', name: 'Lubricate', siteId: 'site_1', assetId: 'asset_1', assetIds: ['asset_1', 'asset_2'] };
    service.getScheduleById = vi.fn().mockResolvedValue(schedule);
    const realEngine = new PmScheduleEngine(new RecurrenceEngine());
    engine.createWorkOrderFromSchedule.mockImplementation(realEngine.createWorkOrderFromSchedule);
    engine.assetIdsOf.mockImplementation(realEngine.assetIdsOf);
    woRepo.saveWorkOrder.mockImplementation(async (workOrder) => workOrder);

    const workOrder = await service.generateWorkOrder('s1', 'user_1');

    expect(woRepo.saveWorkOrder).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ siteId: 'site_1' }));
    expect(woRepo.saveWorkOrderAsset.mock.calls).toEqual([
      [{ id: expect.any(String), tenantId: 't1', workOrderId: workOrder.id, assetId: 'asset_1' }],
      [{ id: expect.any(String), tenantId: 't1', workOrderId: workOrder.id, assetId: 'asset_2' }],
    ]);
  });

  describe('#384 TC4 one failing schedule does not stop the others', () => {
    const dueSchedules = [{ id: 's1' }, { id: 's2' }, { id: 's3' }];

    beforeEach(() => {
      vi.spyOn(Logger.prototype, 'error').mockReturnValue(undefined);
      orchestrator.processDueSchedule.mockRejectedValueOnce(new Error('no connection'));
    });

    it('in a run a user starts, which counts those that succeeded', async () => {
      pmRepo.findDueSchedules.mockResolvedValue(dueSchedules);

      await expect(service.runAutoGeneration()).resolves.toBe(2);

      expect(orchestrator.processDueSchedule).toHaveBeenCalledTimes(3);
      expect(Logger.prototype.error).toHaveBeenCalledExactlyOnceWith(
        'Failed to process PM schedule s1 of tenant t1',
        expect.stringContaining('no connection'),
      );
    });

    it('after a meter reading', async () => {
      pmRepo.findAllActive.mockResolvedValue([]);
      engine.evaluateMeterDue.mockReturnValue(dueSchedules);

      await service.recordMeterReading('asset_1', 1200, IntervalType.RuntimeHours, 'user_1');

      expect(orchestrator.processDueSchedule).toHaveBeenCalledTimes(3);
      expect(orchestrator.processDueSchedule).toHaveBeenLastCalledWith('t1', { id: 's3' }, expect.any(Date), 1200);
    });
  });
});
