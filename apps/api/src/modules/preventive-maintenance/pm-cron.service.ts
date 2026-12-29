import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  PM_SCHEDULE_REPOSITORY,
  PmScheduleRepository,
  EVENT_BUS,
  JsonObject,
} from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';
import dayjs from 'dayjs';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import { JOB, QUEUE_MAINTENANCE, isBullDriver, tenantJobPriority } from '../../scheduler/scheduler.constants';
import { injectTraceContext } from '../../scheduler/tracing-helpers';
import { PmGenerationOrchestrator } from '@aiopsxpert/preventive-maintenance';

const LOCK_KEY = 'pm-generation-global';
const JOB_LABEL = 'pm-generation';

@Injectable()
export class PmCronService {
  private readonly logger = new Logger(PmCronService.name);

  constructor(
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(PM_SCHEDULE_REPOSITORY)
    private readonly pmRepo: PmScheduleRepository,
    private readonly orchestrator: PmGenerationOrchestrator,
    private readonly lockService: DistributedLockService,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    private readonly metrics: MetricsService,
    @InjectQueue(QUEUE_MAINTENANCE) private readonly maintenanceQueue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async handleAutoGeneration() {
    if (isBullDriver(JOB.pmGenerate)) return;
    const globalLock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!globalLock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      this.logger.debug('PM auto-generation already running on another instance. Skipping.');
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doGenerateAllTenantsInline(globalLock);
  }

  /**
   * BullMQ entry point — DISPATCHER role. Fans the cron out into one child
   * job per tenant onto the same queue. A slow tenant blocks only itself; the
   * worker concurrency (default 4) processes tenants in parallel.
   *
   * Idempotency: child jobId = `pm.generate-for-tenant-<tenantId>-<hour>`, with
   * the hour in UTC (`2026-12-29T06`). Re-firing the cron during the same hour
   * dedupes naturally via BullMQ. The id has no colon: BullMQ refuses a custom
   * id with colons, except exactly two (kept for old repeatable jobs).
   */
  async runOnce(): Promise<void> {
    const tenants = await this.tenantConfigRepo.findAll();
    const slot = this.hourSlot(new Date());
    const hour = slot.slice(0, 13); // '2026-12-29T06': the minutes would add colons to the job id
    this.logger.log(`PM dispatcher: enqueueing ${tenants.length} tenant child jobs for slot ${slot}`);
    const traceCarrier = injectTraceContext();
    for (const tenant of tenants) {
      const tier = (tenant as { tier?: 'enterprise' | 'pro' | 'free' }).tier;
      await this.maintenanceQueue.add(
        JOB.pmGenerateForTenant,
        { tenantId: tenant.tenantId, slot, ...traceCarrier },
        {
          jobId: `${JOB.pmGenerateForTenant}-${tenant.tenantId}-${hour}`,
          priority: tenantJobPriority(JOB.pmGenerateForTenant, tier),
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
          removeOnComplete: { age: 86_400, count: 5_000 },
          removeOnFail: { age: 604_800, count: 1_000 },
        },
      );
    }
  }

  /**
   * Per-tenant entry point — invoked by the maintenance-jobs processor when
   * a `pm.generate-for-tenant` job is picked up. This is where the real work
   * happens.
   */
  async runOnceForTenant(tenantId: string): Promise<void> {
    await this.processTenant(tenantId);
  }

  /**
   * Legacy path (used when `SCHEDULER_PM_DRIVER` is unset). Iterates tenants
   * sequentially in a single process — fine for single-replica deployments.
   * Removed once the BullMQ path is stable across all production tenants.
   */
  private async doGenerateAllTenantsInline(globalLock: LockHandle | null): Promise<void> {
    this.logger.log('Starting multi-tenant PM auto-generation cron job...');

    try {
      const tenants = await this.tenantConfigRepo.findAll();
      this.logger.log(`Found ${tenants.length} tenants for PM processing.`);

      for (const tenant of tenants) {
        await this.processTenant(tenant.tenantId);
      }

      this.logger.log('Multi-tenant PM auto-generation completed.');
    } catch (error) {
      this.logger.error('Failed to run multi-tenant PM auto-generation', (error as Error).stack);
    } finally {
      if (globalLock) await this.lockService.releaseLock(globalLock);
    }
  }

  private async processTenant(tenantId: string) {
    // Per-tenant PG advisory lock — defence-in-depth against a misconfigured
    // dispatcher enqueueing two child jobs for the same tenant+slot. BullMQ's
    // deterministic jobId already prevents that, but a lost-DB-row scenario
    // could still produce duplicates.
    const tenantLock = await this.lockService.tryAcquireLock(`pm-gen:${tenantId}`);
    if (!tenantLock) return;

    try {
      this.logger.debug(`Processing PMs for tenant: ${tenantId}`);
      await this.orchestrator.recoverMissedExecutions(tenantId, new Date());
      await this.checkNotifications(tenantId);
    } catch (error) {
      this.logger.error(`Error processing tenant ${tenantId}`, (error as Error).stack);
    } finally {
      await this.lockService.releaseLock(tenantLock);
    }
  }

  private async checkNotifications(tenantId: string) {
    const now = new Date();
    // 1. Upcoming PMs (2 days before)
    const threshold = dayjs(now).add(2, 'day').toDate();
    const upcoming = await this.pmRepo.findUpcoming(tenantId, threshold);
    for (const schedule of upcoming) {
      this.eventBus.publish({
        tenantId,
        eventType: 'PmUpcoming',
        sourceSystem: 'mms-api',
        payload: { scheduleId: schedule.id, dueDate: schedule.nextDueDate } as JsonObject,
      });
    }

    // 2. Missed PMs
    const missed = await this.pmRepo.findMissed(tenantId, now);
    for (const schedule of missed) {
      this.eventBus.publish({
        tenantId,
        eventType: 'PmMissed',
        sourceSystem: 'mms-api',
        payload: { scheduleId: schedule.id, dueDate: schedule.nextDueDate } as JsonObject,
      });
    }
  }

  private hourSlot(d: Date): string {
    const slot = new Date(d);
    slot.setUTCMinutes(0, 0, 0);
    return slot.toISOString();
  }
}
