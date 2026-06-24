import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Job } from 'bullmq';
import { JOB, QUEUE_INTEGRATION, queueRateLimit, schedulerRole } from '../scheduler.constants';
import { extractParentContext, withJobSpan } from '../tracing-helpers';
import { getJobLogger, runWithLogContext } from '../../common/logger/log-context';
import { MetricsService } from '../../common/metrics/metrics.service';
import { NotificationService } from '../../modules/notifications/notification.service';

const limit = queueRateLimit(QUEUE_INTEGRATION);

/**
 * Worker for `integration-jobs` queue — outbound side-effects: notifications,
 * SLA escalations, future third-party API calls.
 *
 * Rate-limited per `queueRateLimit(QUEUE_INTEGRATION)` because vendor APIs
 * (WhatsApp, SendGrid, etc.) publish hard rate caps and a midnight cron
 * burst could blow through them. Limit is applied at Worker construction
 * via `@Processor(..., { limiter })` so BullMQ enforces it broker-side
 * before the handler ever runs.
 *
 * Concurrency: 8. These jobs are mostly network-bound (HTTP round-trips),
 * so a few in parallel is fine. Adjust per worker pod via env if needed.
 *
 * Idempotency: jobs land here from the Kafka → BullMQ bridge with a
 * deterministic `jobId = <jobName>:<eventId>`. Re-delivery from Kafka after
 * a rebalance hits BullMQ's deterministic-jobId dedupe → enqueued once.
 * Handlers also dedupe at the side-effect boundary (e.g. NotificationService
 * checks `already-sent` markers per event id).
 */
@Processor(QUEUE_INTEGRATION, {
  concurrency: 8,
  limiter: limit && limit.max > 0 ? { max: limit.max, duration: limit.duration } : undefined,
})
export class IntegrationJobsProcessor extends WorkerHost {
  private readonly logger = new Logger(IntegrationJobsProcessor.name);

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
      { tenantId, jobId: String(job.id ?? ''), jobName: job.name, queue: QUEUE_INTEGRATION, traceId: data?.traceparent },
      () =>
        withJobSpan(
          { queue: QUEUE_INTEGRATION, job: job.name, jobId: String(job.id ?? ''), attempt: job.attemptsMade, tenantId },
          parentCtx,
          async () => this.dispatch(job),
        ),
    );
  }

  private async dispatch(job: Job): Promise<void> {
    const end = this.metrics.jobDuration.startTimer({ queue: QUEUE_INTEGRATION, job: job.name, status: 'unknown' });
    try {
      switch (job.name) {
        case JOB.notificationSend: {
          const svc = this.moduleRef.get(NotificationService, { strict: false });
          await this.handleNotificationSend(svc, job);
          break;
        }
        case JOB.escalationNotify: {
          const svc = this.moduleRef.get(NotificationService, { strict: false });
          await this.handleEscalationNotify(svc, job);
          break;
        }
        default:
          throw new Error(`Unknown integration job ${job.name}`);
      }
      end({ status: 'success' });
    } catch (err) {
      end({ status: 'error' });
      getJobLogger(IntegrationJobsProcessor.name).error(
        { stack: (err as Error).stack, err: (err as Error).message },
        `Job ${job.name} (${job.id}) failed`,
      );
      throw err;
    }
  }

  private async handleNotificationSend(svc: NotificationService, job: Job): Promise<void> {
    const data = job.data as { tenantId?: string; eventId?: string; payload?: Record<string, unknown> };
    if (!data.tenantId) throw new Error('notification.send job missing tenantId');
    // Delegate to NotificationService. Semantic dedupe lives there (per
    // architecture/idempotency.md — bridged events carry eventId for the
    // "already-sent?" check).
    await (svc as unknown as { sendForEvent?: (input: Record<string, unknown>) => Promise<void> }).sendForEvent?.({
      tenantId: data.tenantId,
      eventId: data.eventId,
      payload: data.payload,
      kind: 'wo_created',
    });
  }

  private async handleEscalationNotify(svc: NotificationService, job: Job): Promise<void> {
    const data = job.data as { tenantId?: string; eventId?: string; payload?: Record<string, unknown> };
    if (!data.tenantId) throw new Error('escalation.notify job missing tenantId');
    await (svc as unknown as { sendForEvent?: (input: Record<string, unknown>) => Promise<void> }).sendForEvent?.({
      tenantId: data.tenantId,
      eventId: data.eventId,
      payload: data.payload,
      kind: 'sla_breached',
      urgent: true,
    });
  }
}
