import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Queue } from 'bullmq';
import { DistributedLockService } from '@aiopsxpert/database';
import {
  ASSET_HEALTH_SCORE_REPOSITORY,
  ASSET_REPOSITORY,
  AssetHealthRepository,
  AssetRepository,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
} from '@aiopsxpert/domain';
import { MetricsService } from '../../common/metrics/metrics.service';
import { JOB, JOB_PRIORITY, JOB_RETRY, QUEUE_MAINTENANCE, isBullDriver } from '../../scheduler/scheduler.constants';
import { injectTraceContext } from '../../scheduler/tracing-helpers';
import { AssetHealthCalculator } from './asset-health.calculator';

const LOCK_KEY = 'asset-health-global';
const JOB_LABEL = 'asset-health';

/** Computes the health score of every asset once a day. Must not inject `TenantContext`: no request starts this run. */
@Injectable()
export class AssetHealthCronService {
  private readonly logger = new Logger(AssetHealthCronService.name);

  constructor(
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(ASSET_HEALTH_SCORE_REPOSITORY)
    private readonly healthRepo: AssetHealthRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantRepo: TenantConfigRepository,
    @Inject(AssetHealthCalculator)
    private readonly calculator: AssetHealthCalculator,
    @Inject(DistributedLockService)
    private readonly lockService: DistributedLockService,
    @Inject(MetricsService)
    private readonly metrics: MetricsService,
    @InjectQueue(QUEUE_MAINTENANCE)
    private readonly maintenanceQueue: Queue,
  ) {}

  /** Runs without the queue, on the one server that gets the lock. */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runNightly(): Promise<void> {
    if (isBullDriver(JOB.assetHealthDaily)) return;
    const lock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!lock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    try {
      await this.computeTenantsInTurn();
    } finally {
      await this.lockService.releaseLock(lock);
    }
  }

  /**
   * Called by the queue at 02:00: adds one job per tenant. BullMQ ignores a second job with the same id.
   *
   * - Uniqueness key: tenant, asset and UTC day.
   * - Transactional guard: none in the database, so two runs at the same moment can each store a score.
   * - Semantic dedupe: not needed, nothing is sent.
   * - Replay: safe, a repeat skips the assets that have a score of that day.
   */
  async runOnce(): Promise<void> {
    const tenants = await this.tenantRepo.findAll();
    const day = utcDay(new Date());
    const { attempts, backoffDelayMs } = JOB_RETRY[JOB.assetHealthDailyForTenant];
    const traceContext = injectTraceContext();
    await this.maintenanceQueue.addBulk(
      tenants.map(({ tenantId }) => ({
        name: JOB.assetHealthDailyForTenant,
        data: { tenantId, ...traceContext },
        opts: {
          jobId: `${JOB.assetHealthDailyForTenant}:${tenantId}:${day}`,
          priority: JOB_PRIORITY[JOB.assetHealthDailyForTenant],
          attempts,
          backoff: { type: 'exponential', delay: backoffDelayMs },
        },
      })),
    );
    this.logger.log(`Asset health: ${tenants.length} tenant jobs added for ${day}`);
  }

  /**
   * Computes each asset that has no score of this UTC day yet. Throws at the end when some assets failed, so that the
   * queue tries again; the others are skipped then.
   */
  async runOnceForTenant(tenantId: string): Promise<void> {
    const now = new Date();
    const [assets, latestScores, maintenanceLog] = await Promise.all([
      this.assetRepo.listAllByTenant(tenantId),
      this.healthRepo.findPortfolio(tenantId),
      this.calculator.readMaintenanceLog(tenantId, now),
    ]);
    const scoresOfToday = latestScores.filter((score) => utcDay(score.computedAt) === utcDay(now));
    const computedAssetIds = new Set(scoresOfToday.map((score) => score.assetId));
    const dueAssets = assets.filter((asset) => !computedAssetIds.has(asset.id));

    let failedCount = 0;
    // One after the other: each asset takes five reads, and a tenant can have thousands of assets.
    for (const { id: assetId } of dueAssets) {
      try {
        await this.calculator.computeAndSave({ tenantId, assetId, now, maintenanceLog });
      } catch (error) {
        failedCount++;
        this.logger.warn(`Health score failed for asset ${assetId} (tenant ${tenantId}): ${error}`);
      }
    }

    if (failedCount > 0) {
      throw new Error(`Asset health of tenant ${tenantId}: ${failedCount} of ${dueAssets.length} assets failed`);
    }
    this.logger.log(`Asset health of tenant ${tenantId}: ${dueAssets.length} of ${assets.length} assets computed`);
  }

  private async computeTenantsInTurn(): Promise<void> {
    for (const { tenantId } of await this.tenantRepo.findAll()) {
      try {
        await this.runOnceForTenant(tenantId);
      } catch (error) {
        // One tenant that fails must not stop the others.
        this.logger.error(`Asset health run failed (tenant ${tenantId})`, error instanceof Error ? error.stack : String(error));
      }
    }
  }
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
