import { isTimeZone } from 'class-validator';
import { maxIntervalValue } from '@aiopsxpert/api-contracts';
import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  PmScheduleRepository,
  MaintenanceSchedule,
  WorkOrderRepository,
  AssetRepository,
  WorkOrder,
  WorkOrderStatus,
  WorkOrderPriority,
  PmExecutionLog,
} from '@aiopsxpert/domain';
import {
  WorkOrderType,
  TenantContext,
  PM_SCHEDULE_REPOSITORY,
  WORK_ORDER_REPOSITORY,
  ASSET_REPOSITORY,
  TENANT_CONFIG_REPOSITORY,
  METER_READING_REPOSITORY,
  PM_EXECUTION_LOG_REPOSITORY,
  SHUTDOWN_WINDOW_REPOSITORY,
  PM_CATEGORY_CONFIG_REPOSITORY,
  PmExecutionLogRepository,
  ShutdownWindowRepository,
  PmCategoryConfigRepository,
  MeterReadingRepository,
  TenantConfigRepository,
  MeterReading,
  IntervalType,
  CalendarRepository,
  CALENDAR_REPOSITORY,
  PM_SCHEDULE_ENGINE,
  EntityNotFoundError,
  ValidationError,
} from '@aiopsxpert/domain';
import {
  PmScheduleEngine,
  PmGenerationOrchestrator,
  RecurrenceEngine,
  PmLifecycleEngine,
  PmNumberingEngine,
  applyAemRiskAdjustment,
} from '@aiopsxpert/preventive-maintenance';
// Ids are plain uuids, never createId('<prefix>'): the tables written here store id as uuid.
import { createId } from '@aiopsxpert/utils';
import dayjs from 'dayjs';

@Injectable()
export class PmService {
  private readonly logger = new Logger(PmService.name);

  constructor(
    @Inject(PM_SCHEDULE_REPOSITORY)
    private readonly pmRepo: PmScheduleRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(PM_SCHEDULE_ENGINE)
    private readonly engine: PmScheduleEngine,
    @Inject(METER_READING_REPOSITORY)
    private readonly meterRepo: MeterReadingRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(PM_EXECUTION_LOG_REPOSITORY)
    private readonly logRepo: PmExecutionLogRepository,
    @Inject(SHUTDOWN_WINDOW_REPOSITORY)
    private readonly shutdownRepo: ShutdownWindowRepository,
    @Inject(PM_CATEGORY_CONFIG_REPOSITORY)
    private readonly categoryRepo: PmCategoryConfigRepository,
    @Inject(CALENDAR_REPOSITORY)
    private readonly calendarRepo: CalendarRepository,
    private readonly orchestrator: PmGenerationOrchestrator,
    private readonly recurrenceEngine: RecurrenceEngine,
    private readonly lifecycleEngine: PmLifecycleEngine,
    private readonly numberingEngine: PmNumberingEngine,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async createSchedule(schedule: MaintenanceSchedule): Promise<MaintenanceSchedule> {
    if (schedule.timezone && !isTimeZone(schedule.timezone)) {
      throw new ValidationError(`${schedule.timezone} is not a time zone`);
    }
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(this.tenantId);
    schedule.timezone = schedule.timezone || tenantConfig?.defaultTimezone || 'UTC';
    if (!schedule.code) {
      schedule.code = await this.pmRepo.generateNextCode(this.tenantId, 'PM');
    }
    schedule.tenantId = this.tenantId;
    schedule.id = schedule.id || createId();
    schedule.status = schedule.status || ('draft' as any);
    schedule.dualTriggerMode = schedule.dualTriggerMode || 'time_only';
    schedule.requiresLoto = schedule.requiresLoto ?? false;

    // AEM risk adjustment — only applied when the schedule is AEM-eligible.
    // Manufacturing schedules (aemEligible=undefined/false) pass through unchanged.
    if (schedule.aemEligible && schedule.aemCategory) {
      const execLogs = await this.logRepo.findByScheduleId(this.tenantId, schedule.id);
      const failureCount = execLogs.filter((l: any) => (l as any).status === 'failed').length;
      const lastFailure = execLogs
        .filter((l: any) => (l as any).status === 'failed')
        .sort((a: any, b: any) => new Date(b.executionDate).getTime() - new Date(a.executionDate).getTime())[0]?.executionDate;
      schedule = applyAemRiskAdjustment(schedule, {
        failureCount,
        totalExecutions: execLogs.length,
        lastFailureDate: lastFailure ? new Date(lastFailure) : undefined,
      });
    }
    schedule.requiresPermit = schedule.requiresPermit ?? false;
    schedule.autoCreateWorkOrder = schedule.autoCreateWorkOrder ?? true;
    schedule.isActive = true;
    schedule.version = 1;
    if (!schedule.nextDueDate) {
      schedule.nextDueDate = this.recurrenceEngine.calculateNextDueDate(schedule, null, schedule.timezone);
    }
    return this.pmRepo.save(schedule);
  }

  async getSchedules(): Promise<MaintenanceSchedule[]> {
    return this.pmRepo.findAllActive(this.tenantId);
  }

  async getScheduleById(id: string): Promise<MaintenanceSchedule> {
    const schedule = await this.pmRepo.findById(this.tenantId, id);
    if (!schedule) throw new EntityNotFoundError('PmSchedule', id);
    return schedule;
  }

  async updateSchedule(id: string, updates: Partial<MaintenanceSchedule>, userId: string): Promise<MaintenanceSchedule> {
    const existing = await this.getScheduleById(id);
    assertIntervalFits(existing, updates);

    // Check if we should create a new revision
    const criticalFields: (keyof MaintenanceSchedule)[] = [
      'intervalType',
      'intervalValue',
      'rrule',
      'checklistTemplateId',
      'procedureId',
    ];
    const hasCriticalChange = criticalFields.some((field) => updates[field] !== undefined && updates[field] !== existing[field]);

    if (hasCriticalChange) {
      const newVersion = (existing.version || 1) + 1;
      const revision: any = {
        version: newVersion,
        changedBy: userId,
        changedAt: new Date(),
        changeDescription: updates.description || 'Critical scheduling parameters updated',
      };
      existing.revisionHistory = [...(existing.revisionHistory || []), revision];
      existing.version = newVersion;
    }

    const updated = { ...existing, ...updates };
    return this.pmRepo.save(updated);
  }

  async deleteSchedule(id: string): Promise<void> {
    await this.pmRepo.delete(this.tenantId, id);
  }

  async activateSchedule(id: string, userId: string): Promise<MaintenanceSchedule> {
    const schedule = await this.getScheduleById(id);
    const updated = this.lifecycleEngine.transition(schedule, 'active' as any, userId);
    return this.pmRepo.save(updated);
  }

  async deactivateSchedule(id: string, reason: string | undefined, userId: string): Promise<MaintenanceSchedule> {
    const schedule = await this.getScheduleById(id);
    const updated = this.lifecycleEngine.transition(schedule, 'inactive' as any, userId, reason);
    return this.pmRepo.save(updated);
  }

  async getOverduePms(): Promise<MaintenanceSchedule[]> {
    return this.pmRepo.findMissed(this.tenantId, new Date());
  }

  async generateWorkOrder(scheduleId: string, userId: string): Promise<any> {
    const tenantId = this.tenantId;
    const schedule = await this.getScheduleById(scheduleId);

    const woData = this.engine.createWorkOrderFromSchedule(schedule, tenantId, userId);

    // Use the correct WorkOrderRepository interface method
    const workOrderToSave: WorkOrder = {
      ...woData,
      id: woData.id ?? createId(),
      tenantId,
      status: 'created' as WorkOrderStatus,
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1,
      createdAt: new Date(),
      createdBy: userId,
    } as WorkOrder;

    const savedWo = await this.woRepo.saveWorkOrder(workOrderToSave);
    for (const assetId of this.engine.assetIdsOf(schedule)) {
      await this.woRepo.saveWorkOrderAsset({ id: createId(), tenantId, workOrderId: savedWo.id, assetId });
    }

    schedule.lastExecutedDate = new Date();
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    schedule.nextDueDate = this.recurrenceEngine.calculateNextDueDate(
      schedule,
      schedule.lastExecutedDate,
      schedule.timezone || tenantConfig?.defaultTimezone || 'UTC',
    );
    await this.pmRepo.save(schedule);

    return savedWo;
  }

  async getCalendarData(month: number, year: number): Promise<any> {
    const tenantId = this.tenantId;
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    const tz = tenantConfig?.defaultTimezone || 'UTC';

    const from = dayjs().year(year).month(month).startOf('month').toDate();
    const to = dayjs().year(year).month(month).endOf('month').toDate();

    const schedules = await this.pmRepo.findAllActive(tenantId);
    const pmDates: any[] = [];
    for (const s of schedules) {
      const dates = this.recurrenceEngine.forecast(s, from, to, tz);
      for (const d of dates) {
        pmDates.push({ date: d, scheduleId: s.id, name: s.name, category: s.category });
      }
    }

    const shutdowns = await this.shutdownRepo.findAll(tenantId);
    const shutdownsInMonth = shutdowns.filter((sw) => dayjs(sw.startDate).isBefore(to) && dayjs(sw.endDate).isAfter(from));

    const calendars = await this.calendarRepo.findCalendarByTenant(tenantId);
    const holidays: any[] = [];
    for (const cal of calendars) {
      const calHolidays = await this.calendarRepo.findHolidaysByCalendar(tenantId, cal.id);
      holidays.push(...calHolidays.filter((h) => dayjs(h.date).isAfter(from) && dayjs(h.date).isBefore(to)));
    }

    return { pmDates, shutdowns: shutdownsInMonth, holidays };
  }

  async runAutoGeneration(): Promise<number> {
    const tenantId = this.tenantId;
    const dueSchedules = await this.pmRepo.findDueSchedules(tenantId, new Date());
    return this.processDueSchedules(dueSchedules);
  }

  /** Goes on after a schedule that fails. Returns how many succeeded. */
  private async processDueSchedules(schedules: MaintenanceSchedule[], meterValue?: number): Promise<number> {
    const tenantId = this.tenantId;
    let count = 0;
    for (const schedule of schedules) {
      try {
        await this.orchestrator.processDueSchedule(tenantId, schedule, new Date(), meterValue);
        count++;
      } catch (error) {
        const stack = error instanceof Error ? error.stack : String(error);
        this.logger.error(`Failed to process PM schedule ${schedule.id} of tenant ${tenantId}`, stack);
      }
    }
    return count;
  }

  async recordMeterReading(assetId: string, value: number, meterType: IntervalType, userId: string): Promise<MeterReading> {
    const tenantId = this.tenantId;
    const reading: MeterReading = {
      id: createId(),
      tenantId,
      assetId,
      readingDate: new Date(),
      value,
      meterType,
      recordedBy: userId,
      source: 'manual',
    };

    const saved = await this.meterRepo.save(reading);

    // Trigger PM evaluation for this asset's meter-based PMs
    const schedules = await this.pmRepo.findAllActive(tenantId);
    const assetSchedules = schedules.filter((s) => s.assetId === assetId || (s.assetIds && s.assetIds.includes(assetId)));

    const dueSchedules = this.engine.evaluateMeterDue(assetSchedules, meterType, value);

    await this.processDueSchedules(dueSchedules, value);

    return saved;
  }

  async getForecast(assetId?: string, siteId?: string, months: number = 3): Promise<any[]> {
    const tenantId = this.tenantId;
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    if (!tenantConfig) throw new EntityNotFoundError('TenantConfig', tenantId);

    const schedules = await this.pmRepo.findAllActive(tenantId);
    const filtered = schedules.filter((s) => {
      if (assetId && s.assetId !== assetId) return false;
      if (siteId && s.siteId !== siteId) return false;
      return true;
    });

    const from = new Date();
    const to = new Date();
    to.setMonth(to.getMonth() + months);

    // Get calendar and shutdowns
    const calendars = await this.calendarRepo.findCalendarByTenant(tenantId);
    const calendar = calendars[0]; // Assuming one primary calendar for now
    const shutdowns = siteId ? await this.shutdownRepo.findActiveBySite(tenantId, siteId, from) : [];

    const results: any[] = [];
    for (const schedule of filtered) {
      const calHolidays = calendar ? await this.calendarRepo.findHolidaysByCalendar(tenantId, calendar.id) : [];
      const dates = this.recurrenceEngine.forecast(
        schedule,
        from,
        to,
        tenantConfig.defaultTimezone,
        calendar,
        calHolidays,
        shutdowns,
      );
      results.push({
        scheduleId: schedule.id,
        scheduleName: schedule.name,
        dates,
      });
    }

    return results;
  }

  async skipSchedule(scheduleId: string, reason: string, userId: string): Promise<PmExecutionLog> {
    const tenantId = this.tenantId;
    const schedule = await this.getScheduleById(scheduleId);

    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    if (!tenantConfig) throw new EntityNotFoundError('TenantConfig', tenantId);

    const { log, nextDueDate, nextDueOdometer, nextDueRuntimeHours } = this.engine.prepareGeneration(
      schedule,
      tenantConfig,
      new Date(),
    );

    log.status = 'skipped';
    log.skipReason = reason;
    log.generatedBy = userId;

    const savedLog = await this.logRepo.save(log);

    // Update schedule to next cycle
    schedule.lastExecutedDate = new Date();
    if (nextDueDate) {
      schedule.nextDueDate = nextDueDate;
    }
    if (nextDueOdometer) {
      schedule.nextDueOdometer = nextDueOdometer;
    }
    if (nextDueRuntimeHours) {
      schedule.nextDueRuntimeHours = nextDueRuntimeHours;
    }
    await this.pmRepo.save(schedule);

    return savedLog;
  }

  async getExecutionLogs(scheduleId: string): Promise<any[]> {
    return this.logRepo.findByScheduleId(this.tenantId, scheduleId);
  }

  async getShutdownWindows(): Promise<any[]> {
    return this.shutdownRepo.findAll(this.tenantId);
  }

  async createShutdownWindow(data: any): Promise<any> {
    return this.shutdownRepo.save({
      ...data,
      id: data.id || createId(),
      tenantId: this.tenantId,
    });
  }

  async getCategories(): Promise<any[]> {
    return this.categoryRepo.findAll(this.tenantId);
  }

  async getTenantConfig(): Promise<any> {
    return this.tenantConfigRepo.findByTenantId(this.tenantId);
  }

  async getMetrics(): Promise<any> {
    const tenantId = this.tenantId;
    const now = new Date();
    const thirtyDaysAgo = dayjs(now).subtract(30, 'day').toDate();

    // 1. Core Counts
    const schedules = await this.pmRepo.findAllActive(tenantId);
    const totalSchedules = schedules.length;
    const missed = await this.pmRepo.findMissed(tenantId, now);
    const overdueCount = missed.length;

    // 2. Historical Compliance (Last 30 days)
    const logs = await this.logRepo.findInDateRange(tenantId, thirtyDaysAgo, now);
    const generated = logs.filter((l: any) => l.status === 'generated').length;
    const skipped = logs.filter((l: any) => l.status === 'skipped').length;
    const failed = logs.filter((l: any) => l.status === 'failed').length;
    const historicalCompliance = generated + skipped + failed > 0 ? (generated / (generated + skipped + failed)) * 100 : 100;

    // 3. Average Completion Time (Last 30 days PM WOs)
    const pmWorkOrders = await this.woRepo.listWorkOrders(tenantId);
    const completedPmWos = pmWorkOrders.filter(
      (wo: any) =>
        wo.type === WorkOrderType.Maintenance &&
        wo.status === WorkOrderStatus.Completed &&
        wo.completedAt &&
        dayjs(wo.completedAt).isAfter(thirtyDaysAgo),
    );

    let avgCompletionTimeHours = 0;
    if (completedPmWos.length > 0) {
      const totalHours = completedPmWos.reduce((sum: number, wo: any) => {
        const duration = dayjs(wo.completedAt).diff(dayjs(wo.createdAt), 'hour', true);
        return sum + duration;
      }, 0);
      avgCompletionTimeHours = totalHours / completedPmWos.length;
    }

    const upcomingCount = schedules.reduce((count, s) => {
      const dates = this.recurrenceEngine.forecast(s, now, dayjs(now).add(7, 'day').toDate(), 'UTC');
      return count + dates.length;
    }, 0);

    return {
      totalActiveSchedules: totalSchedules,
      overdueCount,
      complianceRate: Math.round(historicalCompliance * 100) / 100,
      avgCompletionTimeHours: Math.round(avgCompletionTimeHours * 10) / 10,
      upcomingCount,
      last30Days: {
        generated,
        skipped,
        failed,
      },
      lastCalculatedAt: now,
    };
  }

  async getResourceForecast(fromStr: string, toStr: string, siteId?: string): Promise<any> {
    const tenantId = this.tenantId;
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    const tz = tenantConfig?.defaultTimezone || 'UTC';
    const from = new Date(fromStr);
    const to = new Date(toStr);

    const schedules = await this.pmRepo.findAllActive(tenantId);
    const filtered = siteId ? schedules.filter((s) => s.siteId === siteId) : schedules;

    let totalLaborHours = 0;
    const skillMap: Record<string, number> = {};
    const partMap: Record<string, number> = {};

    for (const s of filtered) {
      const dates = this.recurrenceEngine.forecast(s, from, to, tz);
      const occurrences = dates.length;

      totalLaborHours += ((s.estimatedDurationMinutes || 60) / 60) * occurrences * (s.requiredManpower || 1);

      if (s.skillIds) {
        for (const sk of s.skillIds) {
          skillMap[sk] = (skillMap[sk] || 0) + occurrences;
        }
      }
      if (s.requiredParts) {
        for (const p of s.requiredParts) {
          partMap[p.partId] = (partMap[p.partId] || 0) + p.quantity * occurrences;
        }
      }
    }

    return { totalLaborHours, skillRequirements: skillMap, partsNeeded: partMap };
  }
}

/** Checks the interval with its type as both would be stored, because a change can send only one of them. */
function assertIntervalFits(existing: MaintenanceSchedule, updates: Partial<MaintenanceSchedule>): void {
  if (updates.intervalValue === undefined && updates.intervalType === undefined) return;
  const intervalType = updates.intervalType ?? existing.intervalType;
  const intervalValue = updates.intervalValue ?? existing.intervalValue;
  const limit = maxIntervalValue(intervalType);
  if (intervalValue > limit) {
    throw new ValidationError(`intervalValue ${intervalValue} must not be greater than ${limit} for the type ${intervalType}`);
  }
}
