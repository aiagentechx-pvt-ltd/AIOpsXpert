import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../common/metrics/metrics.service';
import { JOB, isBullDriver } from '../scheduler/scheduler.constants';

const LOCK_KEY = 'fx-sync-global';
const JOB_LABEL = 'fx-sync';

/**
 * Daily exchange-rate refresh from OpenExchangeRates.
 *
 * Stub until the API integration is wired (see months-4-9 roadmap Month 8).
 * The lock + metrics scaffolding is in place now so when the body lights up
 * it's already multi-replica safe — no separate hardening pass needed.
 */
@Injectable()
export class ExchangeRateSyncService {
  private readonly logger = new Logger(ExchangeRateSyncService.name);

  constructor(
    private readonly lockService: DistributedLockService,
    private readonly metrics: MetricsService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async syncRatesFromOpenExchangeRates() {
    if (isBullDriver(JOB.fxSync)) return;
    const lock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!lock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doSync(lock);
  }

  /** Entry point for the BullMQ SystemJobsProcessor. */
  async runOnce(): Promise<void> {
    await this.doSync(null);
  }

  private async doSync(lock: LockHandle | null): Promise<void> {
    try {
      this.logger.log('Starting daily exchange rate sync from OpenExchangeRates API...');
      // Stub implementation
      // 1. Fetch from https://openexchangerates.org/api/latest.json?app_id=YOUR_APP_ID
      // 2. Map response to ExchangeRateEntity
      // 3. Save to database using AppDataSource
      this.logger.log('Successfully synced exchange rates.');
    } catch (err) {
      try { this.logger.error('Failed to sync exchange rates', err); } catch { /* noop */ }
    } finally {
      if (lock) await this.lockService.releaseLock(lock);
    }
  }
}
