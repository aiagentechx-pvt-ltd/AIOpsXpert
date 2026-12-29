import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Job } from 'bullmq';
import { JOB, QUEUE_MAINTENANCE, schedulerRole } from '../scheduler.constants';
import { extractParentContext, withJobSpan } from '../tracing-helpers';
import { getJobLogger, runWithLogContext } from '../../common/logger/log-context';
import { MetricsService } from '../../common/metrics/metrics.service';
import { EscalationCronService } from '../../modules/escalation/escalation-cron.service';
import { OeeCronService } from '../../modules/oee/oee-cron.service';
import { PredictiveCronService } from '../../modules/predictive/predictive-cron.service';
import { PmCronService } from '../../modules/preventive-maintenance/pm-cron.service';
import { AssetHealthCronService } from '../../modules/asset-health/asset-health-cron.service';
import { CalibrationCronService } from '../../modules/calibration/calibration-cron.service';

/**
 * Single worker for the `maintenance-jobs` queue. Routes by `job.name` to the
 * existing cron service's `runOnce()` method.
 *
 * Cron services live in app.module's provider list (not in SchedulerModule),
 * so this processor uses `ModuleRef.get(..., { strict: false })` to resolve
 * them across module scopes at job-process time.
 *
 * Concurrency: 4. Heavy daily crons (pm, calibration, predictive) are mostly
 * IO-bound on the DB; running a few in parallel is safe and accelerates the
 * midnight burst.
 */
@Processor(QUEUE_MAINTENANCE, { concurrency: 4 })
export class MaintenanceJobsProcessor extends WorkerHost {
  private readonly logger = new Logger(MaintenanceJobsProcessor.name);

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly metrics: MetricsService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    if (schedulerRole() === 'api') {
      throw new Error('api-role pod cannot process scheduler jobs');
    }
    const parentCtx = extractParentContext(job.data);
    const data = job.data as { tenantId?: string; traceparent?: string } | undefined;
    const tenantId = data?.tenantId;
    return runWithLogContext(
      { tenantId, jobId: String(job.id ?? ''), jobName: job.name, queue: QUEUE_MAINTENANCE, traceId: data?.traceparent },
      () =>
        withJobSpan(
          { queue: QUEUE_MAINTENANCE, job: job.name, jobId: String(job.id ?? ''), attempt: job.attemptsMade, tenantId },
          parentCtx,
          async () => this.dispatch(job),
        ),
    );
  }

  private async dispatch(job: Job): Promise<void> {
    const end = this.metrics.jobDuration.startTimer({ queue: QUEUE_MAINTENANCE, job: job.name, status: 'unknown' });
    try {
      switch (job.name) {
        case JOB.escalationEvaluate: {
          const svc = this.moduleRef.get(EscalationCronService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.oeeDailyRollup: {
          const svc = this.moduleRef.get(OeeCronService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.predictiveDailyRisk: {
          const svc = this.moduleRef.get(PredictiveCronService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.pmGenerate: {
          // Dispatcher — fans out one child job per tenant.
          const svc = this.moduleRef.get(PmCronService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.pmGenerateForTenant: {
          // Worker — does the actual generation for one tenant.
          const data = job.data as { tenantId?: string };
          if (!data.tenantId) throw new Error('pm.generate-for-tenant job missing tenantId');
          const svc = this.moduleRef.get(PmCronService, { strict: false });
          await svc.runOnceForTenant(data.tenantId);
          break;
        }
        case JOB.calibrationGenerateWo: {
          // Dispatcher — fans out one child job per tenant with enableCalibration.
          const svc = this.moduleRef.get(CalibrationCronService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.calibrationGenerateForTenant: {
          const data = job.data as { tenantId?: string };
          if (!data.tenantId) throw new Error('calibration.generate-for-tenant job missing tenantId');
          const svc = this.moduleRef.get(CalibrationCronService, { strict: false });
          await svc.runOnceForTenant(data.tenantId);
          break;
        }
        case JOB.predictiveDailyRiskForTenant: {
          const data = job.data as { tenantId?: string };
          if (!data.tenantId) throw new Error('predictive.daily-risk-for-tenant job missing tenantId');
          const svc = this.moduleRef.get(PredictiveCronService, { strict: false });
          await svc.runOnceForTenant(data.tenantId);
          break;
        }
        case JOB.assetHealthDaily: {
          const svc = this.moduleRef.get(AssetHealthCronService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.assetHealthDailyForTenant: {
          const data = job.data as { tenantId?: string };
          if (!data.tenantId) throw new Error('asset-health.daily-for-tenant job missing tenantId');
          const svc = this.moduleRef.get(AssetHealthCronService, { strict: false });
          await svc.runOnceForTenant(data.tenantId);
          break;
        }
        default:
          throw new Error(`Unknown maintenance job ${job.name}`);
      }
      end({ status: 'success' });
    } catch (err) {
      end({ status: 'error' });
      // Structured log carries jobId, jobName, tenantId from ALS — per
      // AGENTS.md §Observability Contract.
      getJobLogger(MaintenanceJobsProcessor.name).error(
        { stack: (err as Error).stack, err: (err as Error).message },
        `Job ${job.name} (${job.id}) failed`,
      );
      throw err;
    }
  }
}
