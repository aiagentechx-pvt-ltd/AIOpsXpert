import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Job } from 'bullmq';
import { JOB, QUEUE_SYSTEM, schedulerRole } from '../scheduler.constants';
import { extractParentContext, withJobSpan } from '../tracing-helpers';
import { getJobLogger, runWithLogContext } from '../../common/logger/log-context';
import { MetricsService } from '../../common/metrics/metrics.service';
import { AdminService } from '../../modules/admin/admin.service';
import { ExchangeRateSyncService } from '../../cron/exchange-rate-sync.service';
import { AuditMirrorService } from '../audit-mirror.service';

/**
 * Worker for `system-jobs` queue — admin rollups, FX sync, audit mirror.
 * Concurrency 1: these jobs are infrequent and don't benefit from parallelism.
 */
@Processor(QUEUE_SYSTEM, { concurrency: 1 })
export class SystemJobsProcessor extends WorkerHost {
  private readonly logger = new Logger(SystemJobsProcessor.name);

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly metrics: MetricsService,
    private readonly auditMirror: AuditMirrorService,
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
      { tenantId, jobId: String(job.id ?? ''), jobName: job.name, queue: QUEUE_SYSTEM, traceId: data?.traceparent },
      () =>
        withJobSpan(
          { queue: QUEUE_SYSTEM, job: job.name, jobId: String(job.id ?? ''), attempt: job.attemptsMade, tenantId },
          parentCtx,
          async () => this.dispatch(job),
        ),
    );
  }

  private async dispatch(job: Job): Promise<void> {
    const end = this.metrics.jobDuration.startTimer({ queue: QUEUE_SYSTEM, job: job.name, status: 'unknown' });
    try {
      switch (job.name) {
        case JOB.adminHealthScore: {
          const svc = this.moduleRef.get(AdminService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.fxSync: {
          const svc = this.moduleRef.get(ExchangeRateSyncService, { strict: false });
          await svc.runOnce();
          break;
        }
        case JOB.auditMirror:
          await this.auditMirror.runOnce();
          break;
        default:
          throw new Error(`Unknown system job ${job.name}`);
      }
      end({ status: 'success' });
    } catch (err) {
      end({ status: 'error' });
      getJobLogger(SystemJobsProcessor.name).error(
        { stack: (err as Error).stack, err: (err as Error).message },
        `Job ${job.name} (${job.id}) failed`,
      );
      throw err;
    }
  }
}
