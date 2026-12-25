import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validate as isUuid } from 'uuid';
import { PmService } from './pm.service';
import { 
  MaintenanceSchedule,
  WorkOrderType, 
  WorkOrderStatus,
  IntervalType 
} from '@aiopsxpert/domain';
import dayjs from 'dayjs';

describe('PmService (Integration)', () => {
  let service: PmService;
  
  // Mocks
  const pmRepo = {
    findAllActive: vi.fn(),
    findMissed: vi.fn(),
    findUpcoming: vi.fn(),
    save: vi.fn()
  };
  const logRepo = {
    findInDateRange: vi.fn(),
    save: vi.fn(),
    findByScheduleId: vi.fn()
  };
  const woRepo = {
    listWorkOrders: vi.fn(),
    saveWorkOrder: vi.fn()
  };
  const tenantConfigRepo = {
    findByTenantId: vi.fn()
  };
  const calendarRepo = {
    findCalendarByTenant: vi.fn(),
    findHolidaysByCalendar: vi.fn()
  };
  const shutdownRepo = {
    findActiveBySite: vi.fn(),
    findAll: vi.fn(),
    save: vi.fn()
  };
  const categoryRepo = {
    findAll: vi.fn()
  };
  const orchestrator = {
    processDueSchedule: vi.fn()
  };
  const engine = {
    evaluateMeterDue: vi.fn(),
    prepareGeneration: vi.fn()
  };
  const recurrenceEngine = {
    forecast: vi.fn(),
    calculateNextDueDate: vi.fn()
  };
  const meterRepo = {
    save: vi.fn()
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
      { tenantId: 't1' } as any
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
        { status: 'failed' }
      ]);
      woRepo.listWorkOrders.mockResolvedValue([
        { 
            type: WorkOrderType.Maintenance, 
            status: WorkOrderStatus.Completed, 
            createdAt: dayjs().subtract(2, 'hour').toDate(), 
            completedAt: new Date() 
        }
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
        nextDueDate: dayjs().add(7, 'day').toDate()
      });
      tenantConfigRepo.findByTenantId.mockResolvedValue({ defaultTimezone: 'UTC' });

      await service.skipSchedule('s1', 'Vacation', 'user1');

      expect(logRepo.save).toHaveBeenCalledWith(expect.objectContaining({
        status: 'skipped',
        skipReason: 'Vacation'
      }));
      expect(pmRepo.save).toHaveBeenCalledWith(expect.objectContaining({
        nextDueDate: expect.any(Date)
      }));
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
});
