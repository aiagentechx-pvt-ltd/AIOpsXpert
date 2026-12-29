import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  ASSET_REPOSITORY,
  AssetRepository,
  EVENT_BUS,
  EventBus,
  PREDICTIVE_RISK_REPOSITORY,
  AssetRiskRepository,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
} from '@aiopsxpert/domain';
import { TrendAnalysisService } from './trend-analysis.service';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import {
  JOB,
  QUEUE_MAINTENANCE,
  isBullDriver,
  tenantJobPriority,
} from '../../scheduler/scheduler.constants';
import { injectTraceContext } from '../../scheduler/tracing-helpers';

const LOCK_KEY = 'predictive-risk-global';
const JOB_LABEL = 'predictive-risk';

@Injectable()
export class PredictiveCronService {
  private readonly logger = new Logger(PredictiveCronService.name);

  constructor(
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(PREDICTIVE_RISK_REPOSITORY)
    private readonly riskRepo: AssetRiskRepository,
    private readonly predictiveService: TrendAnalysisService,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantRepo: TenantConfigRepository,
    private readonly lockService: DistributedLockService,
    private readonly metrics: MetricsService,
    @InjectQueue(QUEUE_MAINTENANCE) private readonly maintenanceQueue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async runDailyAnalysis() {
    if (isBullDriver(JOB.predictiveDailyRisk)) return;
    const lock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!lock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doAnalysisAllTenantsInline(lock);
  }

  /**
   * BullMQ entry point — DISPATCHER role. Enqueues one
   * `predictive.daily-risk-for-tenant` job per tenant.
   *
   * Idempotency: child jobId = `predictive.daily-risk-for-tenant:<tenantId>:<day-slot>`.
   */
  async runOnce(): Promise<void> {
    const tenants = await this.tenantRepo.findAll();
    const slot = this.daySlot(new Date());
    this.logger.log(`Predictive dispatcher: enqueueing ${tenants.length} tenant child jobs for slot ${slot}`);
    const traceCarrier = injectTraceContext();
    for (const tenant of tenants) {
      const tier = (tenant as { tier?: 'enterprise' | 'pro' | 'free' }).tier;
      await this.maintenanceQueue.add(
        JOB.predictiveDailyRiskForTenant,
        { tenantId: tenant.tenantId, slot, ...traceCarrier },
        {
          jobId: `${JOB.predictiveDailyRiskForTenant}:${tenant.tenantId}:${slot}`,
          priority: tenantJobPriority(JOB.predictiveDailyRiskForTenant, tier),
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
   * Legacy path (used when `SCHEDULER_PREDICTIVE_DRIVER` is unset).
   */
  private async doAnalysisAllTenantsInline(lock: LockHandle | null): Promise<void> {
    this.logger.log('Starting daily predictive maintenance analysis...');

    try {
      const tenantConfigs = await this.tenantRepo.findAll();
      for (const config of tenantConfigs) {
        await this.processTenant(config.tenantId);
      }

      this.logger.log('Daily predictive analysis complete.');
    } catch (err) {
      this.logger.error('Failed to run daily predictive analysis', err);
    } finally {
      if (lock) await this.lockService.releaseLock(lock);
    }
  }

  private async processTenant(tenantId: string): Promise<void> {
    const assets = await this.assetRepo.listAllByTenant(tenantId);
    this.logger.log(`Scanning ${assets.length} assets for risks (tenant ${tenantId})...`);

    let failedCount = 0;
    for (const asset of assets) {
      try {
        await this.processAsset(tenantId, asset.id);
      } catch (err) {
        // One asset that fails must not stop the others.
        failedCount++;
        this.logger.warn(`Risk analysis failed for asset ${asset.id} (tenant ${tenantId})`, err);
      }
    }
    this.logger.log(
      `Risk analysis complete: ${assets.length - failedCount} analysed, ${failedCount} failed (tenant ${tenantId})`,
    );
  }

  private async processAsset(tenantId: string, assetId: string): Promise<void> {
    const { trend, risk } = await this.predictiveService.analyzeAsset(tenantId, assetId);

    if (risk) {
      await this.riskRepo.upsert(risk);
    }

    if (risk && risk.probabilityOfFailure > 0.7) {
      this.logger.warn(
        `High failure risk detected for Asset ${assetId}: ${Math.round(risk.probabilityOfFailure * 100)}%`,
      );

      await this.eventBus.publish({
        tenantId,
        eventType: 'PredictiveRiskDetected',
        sourceSystem: 'PredictiveEngine',
        payload: { assetId, risk: risk as any, trend: trend as any },
      });
    }
  }

  private daySlot(d: Date): string {
    const slot = new Date(d);
    slot.setUTCHours(0, 0, 0, 0);
    return slot.toISOString().slice(0, 10);
  }
}
