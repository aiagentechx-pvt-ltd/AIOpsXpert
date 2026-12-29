import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  OEE_REPOSITORY,
  OeeRepository,
  OeeRecord,
  ASSET_REPOSITORY,
  AssetRepository,
  AssetStatus,
  Asset,
  DOWNTIME_REPOSITORY,
  DowntimeRepository,
  PRODUCTION_RUN_REPOSITORY,
  ProductionRunRepository,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  EVENT_BUS,
  StandardEventType,
} from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import { JOB, isBullDriver } from '../../scheduler/scheduler.constants';
import { v4 as uuidv4 } from 'uuid';

const LOW_OEE_THRESHOLD = 60;
/** The run stores one record per machine and day, so a shift means that day here. */
const CONSECUTIVE_LOW_SHIFTS = 3;
/**
 * More than the three that count, because the days without planned production among them are left out.
 * A machine with fewer than three planned days among these records gets no review.
 */
const RECENT_RECORDS_LIMIT = 30;

const LOCK_KEY = 'oee-rollup-global';
const JOB_LABEL = 'oee-rollup';

@Injectable()
export class OeeCronService {
  private readonly logger = new Logger(OeeCronService.name);

  constructor(
    @Inject(OEE_REPOSITORY)
    private readonly oeeRepository: OeeRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepository: AssetRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepository: DowntimeRepository,
    @Inject(PRODUCTION_RUN_REPOSITORY)
    private readonly productionRunRepository: ProductionRunRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    private readonly lockService: DistributedLockService,
    private readonly metrics: MetricsService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async generateDailyOeeRecords() {
    if (isBullDriver(JOB.oeeDailyRollup)) return;
    const lock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!lock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doGenerate(lock);
  }

  /** Entry point for the BullMQ MaintenanceJobsProcessor. */
  async runOnce(): Promise<void> {
    await this.doGenerate(null);
  }

  private async doGenerate(lock: LockHandle | null): Promise<void> {
    this.logger.log('Starting daily OEE calculation for all active machines...');

    try {
      const tenants = await this.tenantConfigRepo.findAll();
      for (const tenant of tenants) {
        const tenantId = tenant.tenantId;
        const activeAssets = await this.assetRepository.listAllByTenant(tenantId);

        const yesterdayStart = new Date();
        yesterdayStart.setDate(yesterdayStart.getDate() - 1);
        yesterdayStart.setHours(0, 0, 0, 0);

        const yesterdayEnd = new Date();
        yesterdayEnd.setDate(yesterdayEnd.getDate() - 1);
        yesterdayEnd.setHours(23, 59, 59, 999);

        for (const asset of activeAssets) {
          if (asset.assetType !== 'machine') continue;

          // 1. Get Production Runs for yesterday
          const runs = await this.productionRunRepository.listBySiteAndDate(asset.siteId, yesterdayStart, yesterdayEnd, tenantId);
          const assetRuns = runs.filter((r) => r.assetId === asset.id);

          if (assetRuns.length === 0) continue;

          // 2. Aggregate Production Data
          let totalPlannedProductionTime = 0;
          let totalGoodPieces = 0;
          let totalPieces = 0;
          let weightedIdealCycleTime = 0;

          for (const run of assetRuns) {
            totalPlannedProductionTime += run.plannedProductionTimeMinutes;
            totalGoodPieces += run.goodPiecesProduced;
            totalPieces += run.totalPiecesProduced;
            weightedIdealCycleTime += run.idealCycleTimeSeconds * run.totalPiecesProduced;
          }

          const avgIdealCycleTimeSeconds = totalPieces > 0 ? weightedIdealCycleTime / totalPieces : 0;

          // 3. Get Downtime for yesterday
          const downtimeRecords = await this.downtimeRepository.findByAssetId(tenantId, asset.id);
          const yesterdayDowntime = downtimeRecords.filter(
            (d) => d.startedAt >= yesterdayStart && d.startedAt <= yesterdayEnd && !d.isPlanned,
          );
          const totalDowntimeMinutes = yesterdayDowntime.reduce((sum, d) => sum + (d.durationMinutes || 0), 0);

          // 4. Calculate Metrics
          const actualRunTime = totalPlannedProductionTime - totalDowntimeMinutes;

          const availability = totalPlannedProductionTime > 0 ? (actualRunTime / totalPlannedProductionTime) * 100 : 0;

          const performance = actualRunTime > 0 ? ((totalPieces * avgIdealCycleTimeSeconds) / (actualRunTime * 60)) * 100 : 0;

          const quality = totalPieces > 0 ? (totalGoodPieces / totalPieces) * 100 : 0;

          const oee = (availability * performance * quality) / 10000;

          const record: OeeRecord = {
            id: uuidv4(),
            tenantId: tenantId,
            assetId: asset.id,
            siteId: asset.siteId,
            date: yesterdayStart,
            plannedProductionTime: totalPlannedProductionTime,
            actualRunTime: Math.max(0, actualRunTime),
            idealCycleTime: avgIdealCycleTimeSeconds / 60,
            totalPieces,
            goodPieces: totalGoodPieces,
            availability: Number(Math.min(100, Math.max(0, availability)).toFixed(2)),
            performance: Number(Math.min(100, Math.max(0, performance)).toFixed(2)),
            quality: Number(Math.min(100, Math.max(0, quality)).toFixed(2)),
            oee: Number(Math.min(100, Math.max(0, oee)).toFixed(2)),
          };

          await this.oeeRepository.save(record);

          if (isLowDay(record)) {
            this.logger.warn(`Critically low OEE detected for Asset ${asset.id}: ${record.oee.toFixed(2)}%`);
            await this.checkConsecutiveLowOee(tenantId, asset.id, asset.siteId, record.oee);
          }
        }
      }

      this.logger.log(`OEE calculation completed for yesterday.`);
    } catch (error) {
      this.logger.error('Failed to generate daily OEE records', error);
    } finally {
      if (lock) await this.lockService.releaseLock(lock);
    }
  }

  private async checkConsecutiveLowOee(tenantId: string, assetId: string, siteId: string, latestOee: number): Promise<void> {
    const newestRecords = await this.oeeRepository.listByAsset(assetId, tenantId, RECENT_RECORDS_LIMIT);
    const recentPlannedRecords = newestRecords.filter(hadPlannedProduction).slice(0, CONSECUTIVE_LOW_SHIFTS);
    if (recentPlannedRecords.length < CONSECUTIVE_LOW_SHIFTS) return;
    if (!recentPlannedRecords.every(isLowDay)) return;

    const avgOee = recentPlannedRecords.reduce((sum, r) => sum + r.oee, 0) / recentPlannedRecords.length;
    this.logger.warn(
      `Asset ${assetId} has had OEE < ${LOW_OEE_THRESHOLD}% for ${CONSECUTIVE_LOW_SHIFTS} consecutive shifts (avg ${avgOee.toFixed(1)}%). Triggering maintenance review.`,
    );

    await this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.OeeThresholdBreached,
      sourceSystem: 'OeeCronService',
      payload: {
        assetId,
        siteId,
        consecutiveShifts: CONSECUTIVE_LOW_SHIFTS,
        averageOee: avgOee,
        latestOee,
        threshold: LOW_OEE_THRESHOLD,
      },
    });
  }
}

function hadPlannedProduction({ plannedProductionTime }: OeeRecord): boolean {
  return plannedProductionTime > 0;
}

/** An OEE of 0 counts too: it is the worst day a machine can have. */
function isLowDay(record: OeeRecord): boolean {
  return hadPlannedProduction(record) && record.oee < LOW_OEE_THRESHOLD;
}
