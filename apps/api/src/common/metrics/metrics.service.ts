import { Injectable } from '@nestjs/common';
import {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics,
} from 'prom-client';

/**
 * Industrial-signal Prometheus metrics for the MMS API.
 *
 * The metrics here are the ones identified by the Phase 4 review §13 —
 * MQTT ingestion rate, inference latency, queue backlog, dropped messages,
 * heartbeat loss. Default Node process metrics are also enabled.
 *
 * Scraped via `GET /metrics` (see metrics.controller.ts) which is bypassed
 * by the global auth guard via the existing `@Public()` decorator.
 */
@Injectable()
export class MetricsService {
  readonly registry: Registry;
  readonly ingestionRate: Counter<string>;
  readonly inferenceLatency: Histogram<string>;
  readonly queueBacklog: Gauge<string>;
  readonly droppedMessages: Counter<string>;
  readonly heartbeatLoss: Gauge<string>;
  readonly cronLockAcquired: Counter<string>;
  readonly cronLockContended: Counter<string>;
  readonly jobDuration: Histogram<string>;
  readonly jobFailures: Counter<string>;
  readonly jobActive: Gauge<string>;
  readonly jobDelayed: Gauge<string>;

  constructor() {
    this.registry = new Registry();
    collectDefaultMetrics({ register: this.registry });

    this.ingestionRate = new Counter({
      name: 'mms_iot_ingestion_total',
      help: 'Total IoT readings accepted for ingestion.',
      labelNames: ['tenant', 'protocol'],
      registers: [this.registry],
    });

    this.inferenceLatency = new Histogram({
      name: 'mms_inference_latency_seconds',
      help: 'Latency of inference / detection paths (anomaly, prediction, AI).',
      labelNames: ['tenant', 'feature'],
      buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
      registers: [this.registry],
    });

    this.queueBacklog = new Gauge({
      name: 'mms_queue_backlog',
      help: 'Current queue depth (event bus, sync queue, etc).',
      labelNames: ['queue'],
      registers: [this.registry],
    });

    this.droppedMessages = new Counter({
      name: 'mms_dropped_messages_total',
      help: 'Messages dropped (DLQ, validation failure, expiry, etc).',
      labelNames: ['reason'],
      registers: [this.registry],
    });

    this.heartbeatLoss = new Gauge({
      name: 'mms_device_heartbeat_loss',
      help: '1 when a device has missed its heartbeat window, 0 when healthy.',
      labelNames: ['device'],
      registers: [this.registry],
    });

    this.cronLockAcquired = new Counter({
      name: 'mms_cron_lock_acquired_total',
      help: 'Cron lock acquisitions — how many times this replica won the leader race and executed the job.',
      labelNames: ['job'],
      registers: [this.registry],
    });

    this.cronLockContended = new Counter({
      name: 'mms_cron_lock_contended_total',
      help: 'Cron lock contention — how many times this replica saw the lock already held and skipped the run. Non-zero in multi-replica deployments is proof the lock is doing its job.',
      labelNames: ['job'],
      registers: [this.registry],
    });

    this.jobDuration = new Histogram({
      name: 'mms_job_duration_seconds',
      help: 'BullMQ job execution time, labelled by queue, job name, and final status.',
      labelNames: ['queue', 'job', 'status'],
      buckets: [0.1, 0.5, 1, 5, 15, 60, 300, 900],
      registers: [this.registry],
    });

    this.jobFailures = new Counter({
      name: 'mms_job_failures_total',
      help: 'BullMQ jobs that ended in `failed` after exhausting retries. Labelled by reason.',
      labelNames: ['queue', 'job', 'reason'],
      registers: [this.registry],
    });

    this.jobActive = new Gauge({
      name: 'mms_job_active',
      help: 'Currently-executing BullMQ jobs per queue.',
      labelNames: ['queue'],
      registers: [this.registry],
    });

    this.jobDelayed = new Gauge({
      name: 'mms_job_delayed',
      help: 'BullMQ jobs waiting for their scheduled fire-time per queue.',
      labelNames: ['queue'],
      registers: [this.registry],
    });
  }

  /**
   * Convenience helper for instrumenting inference work — measures the
   * duration of an async function and records it on the latency histogram.
   */
  async timeInference<T>(
    labels: { tenant: string; feature: string },
    fn: () => Promise<T>,
  ): Promise<T> {
    const end = this.inferenceLatency.startTimer(labels);
    try {
      return await fn();
    } finally {
      end();
    }
  }

  metrics(): Promise<string> {
    return this.registry.metrics();
  }

  contentType(): string {
    return this.registry.contentType;
  }
}
