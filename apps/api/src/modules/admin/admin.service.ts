import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { TenantHealth } from '@aiopsxpert/domain';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import { JOB, isBullDriver } from '../../scheduler/scheduler.constants';
import { v4 as uuidv4 } from 'uuid';

const LOCK_KEY = 'admin-health-score-global';
const JOB_LABEL = 'admin-health-score';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly lockService: DistributedLockService,
    private readonly metrics: MetricsService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async calculateHealthScores() {
    if (isBullDriver(JOB.adminHealthScore)) return;
    const lock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!lock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doCalculate(lock);
  }

  /** Entry point for the BullMQ SystemJobsProcessor. */
  async runOnce(): Promise<void> {
    await this.doCalculate(null);
  }

  private async doCalculate(lock: LockHandle | null): Promise<void> {
    this.logger.log('Calculating tenant health scores...');
    // In a real system, we'd query across repositories for all tenants.
    // For now, we simulate writing a record to tenant_health for demo-tenant.
    try {
      const demoTenantId = 'tenant-default';
      
      const health: TenantHealth = {
        id: uuidv4(),
        tenantId: demoTenantId,
        calculatedAt: new Date(),
        dau: 45,
        wau: 120,
        mau: 150,
        woVelocity: 85,
        pmCompliance: 92.5,
        activeWorkers: 18,
        totalAssets: 1284,
        healthScore: 88.5,
        status: 'healthy'
      };

      await this.dataSource.query(
        `INSERT INTO tenant_health (id, "tenantId", calculated_at, dau, wau, mau, wo_velocity, pm_compliance, active_workers, total_assets, health_score, status) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          health.id, health.tenantId, health.calculatedAt, health.dau, health.wau, health.mau, 
          health.woVelocity, health.pmCompliance, health.activeWorkers, health.totalAssets, 
          health.healthScore, health.status
        ]
      );
      this.logger.log(`Health score calculated for tenant ${demoTenantId}.`);
    } catch (e) {
      this.logger.error('Failed to calculate health scores', e);
    } finally {
      if (lock) await this.lockService.releaseLock(lock);
    }
  }

  async getHealthScores(): Promise<TenantHealth[]> {
    // In a production system, this would query the tenant_health table
    // For demo purposes, returning mock data if table is empty
    try {
      const results = await this.dataSource.query('SELECT * FROM tenant_health ORDER BY calculated_at DESC LIMIT 50');
      if (results.length > 0) {
        return results.map((r: any) => ({
          id: r.id,
          tenantId: r.tenantId,
          calculatedAt: r.calculated_at,
          dau: r.dau,
          wau: r.wau,
          mau: r.mau,
          woVelocity: r.wo_velocity,
          pmCompliance: r.pm_compliance,
          activeWorkers: r.active_workers,
          totalAssets: r.total_assets,
          healthScore: r.health_score,
          status: r.status
        }));
      }
    } catch (e) {
      // Table might not exist yet if migrations haven't run
      this.logger.warn('Tenant health table query failed, returning fallback data');
    }

    return [
      {
        id: uuidv4(),
        tenantId: 'tenant-default',
        calculatedAt: new Date(),
        dau: 45,
        wau: 120,
        mau: 150,
        woVelocity: 85,
        pmCompliance: 92.5,
        activeWorkers: 18,
        totalAssets: 1284,
        healthScore: 88.5,
        status: 'healthy'
      },
      {
        id: uuidv4(),
        tenantId: 'tenant-b',
        calculatedAt: new Date(),
        dau: 12,
        wau: 15,
        mau: 18,
        woVelocity: 5,
        pmCompliance: 40.0,
        activeWorkers: 3,
        totalAssets: 250,
        healthScore: 45.0,
        status: 'at_risk'
      }
    ];
  }
}
