import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Queue, QueueEvents } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import {
  JOB,
  JOB_CRON,
  JOB_PRIORITY,
  JOB_RETRY,
  JOB_TO_QUEUE,
  JobName,
  QUEUE_INTEGRATION,
  QUEUE_MAINTENANCE,
  QUEUE_SYSTEM,
  isBullDriver,
  queueRateLimit,
  schedulerRole,
} from './scheduler.constants';
import { MetricsService } from '../common/metrics/metrics.service';

/**
 * Registers repeatable jobs at startup and wires queue-events observers
 * (job-active gauge, job-delayed gauge, failure counter).
 *
 * Scheduler registration only runs on api / all roles — worker pods MUST
 * NOT bootstrap schedulers (silent double-fire risk per the DR runbook).
 *
 * Bootstrap is idempotent: `upsertJobScheduler` with a deterministic ID
 * means a duplicate call is a no-op. Stale schedulers from removed jobs
 * are explicitly cleaned up via `removeJobScheduler` before the upserts.
 */
@Injectable()
export class SchedulerBootstrap implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SchedulerBootstrap.name);
  private readonly queueEvents: QueueEvents[] = [];
  private gaugeInterval?: NodeJS.Timeout;

  constructor(
    @InjectQueue(QUEUE_MAINTENANCE) private readonly maintenanceQueue: Queue,
    @InjectQueue(QUEUE_SYSTEM) private readonly systemQueue: Queue,
    @InjectQueue(QUEUE_INTEGRATION) private readonly integrationQueue: Queue,
    private readonly metrics: MetricsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const role = schedulerRole();
    this.logger.log(`Scheduler role=${role}`);

    // Always observe queue events for metrics, regardless of role.
    this.wireQueueEvents();
    this.startGaugePoll();

    if (role === 'worker') {
      this.logger.log('Worker role — skipping scheduler registration (workers consume only).');
      return;
    }

    await this.registerAllSchedulers();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.gaugeInterval) clearInterval(this.gaugeInterval);
    for (const qe of this.queueEvents) {
      await qe.close();
    }
  }

  private queueFor(jobName: JobName): Queue {
    const queueName = JOB_TO_QUEUE[jobName];
    if (queueName === QUEUE_MAINTENANCE) return this.maintenanceQueue;
    if (queueName === QUEUE_SYSTEM) return this.systemQueue;
    if (queueName === QUEUE_INTEGRATION) return this.integrationQueue;
    throw new Error(`No queue bound for ${queueName}`);
  }

  private async registerAllSchedulers(): Promise<void> {
    const desired = Object.values(JOB) as JobName[];

    // Phase 1: only register schedulers for jobs whose feature flag is `bull`.
    // Otherwise the legacy @Cron handler is the canonical runner and a BullMQ
    // scheduler would cause double-fire.
    const active = desired.filter((j) => isBullDriver(j));

    // Drop stale schedulers no longer in the active set (queue rename / job removal).
    for (const queue of [this.maintenanceQueue, this.systemQueue, this.integrationQueue]) {
      const existing = await queue.getJobSchedulers();
      for (const sched of existing) {
        const id = sched.id ?? sched.key;
        if (!active.includes(id as JobName)) {
          await queue.removeJobScheduler(id as string);
          this.logger.warn(`Removed stale scheduler ${id} on ${queue.name}`);
        }
      }
    }

    // Upsert the active schedulers. Skip jobs that don't have a cron entry
    // (dispatcher / bridge jobs are enqueued ad-hoc, not on a schedule).
    for (const jobName of active) {
      const cron = JOB_CRON[jobName];
      if (!cron) continue;
      const queue = this.queueFor(jobName);
      const retry = JOB_RETRY[jobName];
      const priority = JOB_PRIORITY[jobName];
      await queue.upsertJobScheduler(
        jobName, // jobSchedulerId — deterministic ⇒ duplicate calls are no-ops
        { pattern: cron },
        {
          name: jobName,
          opts: {
            attempts: retry.attempts,
            backoff: retry.backoffDelayMs > 0
              ? { type: 'exponential', delay: retry.backoffDelayMs }
              : undefined,
            priority,
            removeOnComplete: { age: 86_400, count: 5_000 },
            removeOnFail: { age: 604_800, count: 1_000 },
          },
        },
      );
      this.logger.log(`Registered scheduler ${jobName} on ${queue.name} (cron=${cron}, priority=${priority})`);
    }

    // Apply rate limits per queue (currently only integration-jobs has one).
    for (const queue of [this.maintenanceQueue, this.systemQueue, this.integrationQueue]) {
      const limit = queueRateLimit(queue.name as 'maintenance-jobs' | 'system-jobs' | 'integration-jobs');
      if (limit && limit.max > 0) {
        // setGlobalConcurrency-style rate limiting is configured via Queue
        // options at construction time; here we record the intent in logs so
        // ops can see what's active. The actual limiter applies when the
        // queue is constructed in SchedulerModule. See queueRateLimit().
        this.logger.log(`Rate limit on ${queue.name}: max=${limit.max} per ${limit.duration}ms`);
      }
    }

    if (active.length === 0) {
      this.logger.log('No BullMQ schedulers registered — all crons are on the legacy driver.');
    }
  }

  private wireQueueEvents(): void {
    for (const queue of [this.maintenanceQueue, this.systemQueue, this.integrationQueue]) {
      const qe = new QueueEvents(queue.name, { connection: queue.opts.connection });
      qe.on('completed', (args: { jobId?: string }) => {
        this.metrics.jobActive.dec({ queue: queue.name });
        this.logger.debug(`Job ${args.jobId ?? 'unknown'} on ${queue.name} completed`);
      });
      qe.on('failed', (args: { jobId?: string; failedReason?: string }) => {
        this.metrics.jobActive.dec({ queue: queue.name });
        this.metrics.jobFailures.inc({
          queue: queue.name,
          job: args.jobId ?? 'unknown',
          reason: classifyFailure(args.failedReason),
        });
        this.logger.warn(`Job ${args.jobId ?? 'unknown'} on ${queue.name} failed: ${args.failedReason}`);
      });
      qe.on('active', () => {
        this.metrics.jobActive.inc({ queue: queue.name });
      });
      this.queueEvents.push(qe);
    }
  }

  private startGaugePoll(): void {
    const tick = async () => {
      for (const queue of [this.maintenanceQueue, this.systemQueue, this.integrationQueue]) {
        try {
          const counts = await queue.getJobCounts('delayed', 'waiting');
          this.metrics.jobDelayed.set({ queue: queue.name }, counts.delayed ?? 0);
          this.metrics.queueBacklog.set({ queue: queue.name }, counts.waiting ?? 0);
        } catch (e) {
          // Don't crash the loop on Redis hiccups.
          this.logger.debug(`Gauge poll failed for ${queue.name}: ${(e as Error).message}`);
        }
      }
    };
    // Every 15s — matches typical Prometheus scrape interval.
    this.gaugeInterval = setInterval(tick, 15_000);
    void tick();
  }
}

/**
 * Bucket failures into coarse reasons for low-cardinality metrics.
 */
function classifyFailure(message?: string): string {
  if (!message) return 'unknown';
  const m = message.toLowerCase();
  if (m.includes('timeout')) return 'timeout';
  if (m.includes('lock')) return 'lock';
  if (m.includes('connection') || m.includes('econn')) return 'connection';
  if (m.includes('validation')) return 'validation';
  return 'app';
}
