import { Injectable, Logger, Inject } from '@nestjs/common';
import { ModuleRef, ContextIdFactory } from '@nestjs/core';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CalibrationScheduleRepository,
  ASSET_REPOSITORY,
  AssetRepository,
  CalibrationSchedule,
  EVENT_BUS,
  WorkOrderType,
  WorkOrderPriority,
  CalibrationStatus,
  TenantContext,
} from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import { JOB, QUEUE_MAINTENANCE, isBullDriver, tenantJobPriority } from '../../scheduler/scheduler.constants';
import { injectTraceContext } from '../../scheduler/tracing-helpers';
import { WorkOrderService } from '../work-order/work-order.service';

const LOCK_KEY = 'calibration-wo-global';
const JOB_LABEL = 'calibration';

@Injectable()
export class CalibrationCronService {
  private readonly logger = new Logger(CalibrationCronService.name);

  constructor(
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(CALIBRATION_SCHEDULE_REPOSITORY)
    private readonly scheduleRepo: CalibrationScheduleRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    private readonly moduleRef: ModuleRef,
    private readonly lockService: DistributedLockService,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    private readonly metrics: MetricsService,
    @InjectQueue(QUEUE_MAINTENANCE) private readonly maintenanceQueue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleAutoWorkOrders() {
    if (isBullDriver(JOB.calibrationGenerateWo)) return;
    const globalLock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!globalLock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doRunAllTenantsInline(globalLock);
  }

  /**
   * BullMQ entry point — DISPATCHER role. Fans out one `calibration.generate-
   * for-tenant` child job per tenant with `enableCalibration === true`.
   *
   * Idempotency: child jobId = `calibration.generate-for-tenant:<tenantId>:<day-slot>`.
   * Re-firing the cron during the same day dedupes naturally via BullMQ.
   */
  async runOnce(): Promise<void> {
    const tenants = await this.tenantConfigRepo.findAll();
    const slot = this.daySlot(new Date());
    const candidates = tenants.filter((t) => t.enableCalibration);
    this.logger.log(`Calibration dispatcher: enqueueing ${candidates.length} tenant child jobs for slot ${slot}`);
    const traceCarrier = injectTraceContext();
    for (const tenant of candidates) {
      const tier = (tenant as { tier?: 'enterprise' | 'pro' | 'free' }).tier;
      await this.maintenanceQueue.add(
        JOB.calibrationGenerateForTenant,
        { tenantId: tenant.tenantId, slot, ...traceCarrier },
        {
          jobId: `${JOB.calibrationGenerateForTenant}:${tenant.tenantId}:${slot}`,
          priority: tenantJobPriority(JOB.calibrationGenerateForTenant, tier),
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
          removeOnComplete: { age: 86_400, count: 5_000 },
          removeOnFail: { age: 604_800, count: 1_000 },
        },
      );
    }
  }

  /** Per-tenant entry — called by the processor when a fan-out child job fires. */
  async runOnceForTenant(tenantId: string): Promise<void> {
    await this.processTenant(tenantId);
  }

  /**
   * Legacy path (used when `SCHEDULER_CALIBRATION_DRIVER` is unset).
   * Iterates tenants sequentially in a single process.
   */
  private async doRunAllTenantsInline(globalLock: LockHandle | null): Promise<void> {
    this.logger.log('Starting calibration auto-WO cron job...');

    try {
      const tenants = await this.tenantConfigRepo.findAll();
      for (const tenant of tenants) {
        if (tenant.enableCalibration) {
          await this.processTenant(tenant.tenantId);
        }
      }
    } catch (error) {
      this.logger.error('Failed to run calibration auto-WO cron', (error as Error).stack);
    } finally {
      if (globalLock) await this.lockService.releaseLock(globalLock);
    }
  }

  private async processTenant(tenantId: string) {
    const now = new Date();
    const dueSchedules = await this.scheduleRepo.findDue(tenantId, now);

    if (dueSchedules.length > 0) {
      const contextId = ContextIdFactory.create();
      this.moduleRef.registerRequestByContextId(
        { tenantContext: TenantContext.create({ tenantId, userId: 'system-calibration-cron' }) },
        contextId,
      );
      const workOrderService = await this.moduleRef.resolve(WorkOrderService, contextId, { strict: false });

      for (const schedule of dueSchedules) {
        if (schedule.autoCreateWorkOrder && !hasWorkOrderForDueDate(schedule)) {
          try {
            const asset = await this.assetRepo.findById(tenantId, schedule.assetId);
            if (!asset) {
              this.logger.warn(`Asset ${schedule.assetId} not found for calibration schedule ${schedule.id}`);
              continue;
            }

            await workOrderService.createWorkOrder({
              tenantId,
              siteId: asset.siteId || 'default-site',
              title: `Calibration: ${schedule.standardReference}`,
              description: `Auto-generated calibration task for asset ${schedule.assetId}. Standard: ${schedule.standardReference}`,
              type: WorkOrderType.Maintenance,
              priority: WorkOrderPriority.High,
              createdBy: 'system-calibration-cron',
              assetIds: [schedule.assetId],
            });
            await this.scheduleRepo.markWorkOrderCreated(tenantId, schedule.id, schedule.nextDueDate);

            // Update asset status to Due
            asset.calibrationStatus = CalibrationStatus.Due;
            await this.assetRepo.save(asset);

            this.logger.log(`Created calibration WO for asset ${schedule.assetId} (Tenant: ${tenantId})`);
          } catch (err) {
            this.logger.error(`Failed to create calibration WO for schedule ${schedule.id}`, (err as Error).stack);
          }
        }
      }
    }
  }

  private daySlot(d: Date): string {
    const slot = new Date(d);
    slot.setUTCHours(0, 0, 0, 0);
    return slot.toISOString().slice(0, 10); // YYYY-MM-DD
  }
}

/** True when this due date already has its work order. A schedule without a stored date never had one. */
function hasWorkOrderForDueDate({ lastWorkOrderDueDate, nextDueDate }: CalibrationSchedule): boolean {
  return lastWorkOrderDueDate?.getTime() === nextDueDate.getTime();
}
