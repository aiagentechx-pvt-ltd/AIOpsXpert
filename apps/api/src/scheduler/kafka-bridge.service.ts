import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EVENT_BUS, EventBus, IntegrationEvent, StandardEventType } from '@aiopsxpert/domain';
import { QUEUE_INTEGRATION } from './scheduler.constants';
import { injectTraceContext } from './tracing-helpers';

/**
 * Bridge from the domain event bus (Kafka or in-memory) to BullMQ.
 *
 * This is the **canonical enterprise pattern**: domain events fan out across
 * many consumers via Kafka (publish/subscribe, multi-tenant, replay); a
 * subset of consumers needs guaranteed single-execution + retry + DLQ
 * semantics — that's a job, not a message. The bridge translates one to the
 * other.
 *
 * Example mappings:
 *   WorkOrderCreated  → integration-jobs / notification.send
 *   SlaBreached       → integration-jobs / escalation.notify (urgent)
 *
 * Idempotency: derives a deterministic BullMQ `jobId` from the IntegrationEvent
 * id, so re-delivery from Kafka (after a retry or rebalance) does not enqueue
 * twice. See [[architecture/idempotency]].
 *
 * Trace propagation: copies the active OTel context into job.data so the
 * BullMQ worker span links back to the event-bus consumer span.
 */
@Injectable()
export class KafkaBridgeService implements OnModuleInit {
  private readonly logger = new Logger(KafkaBridgeService.name);

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    @InjectQueue(QUEUE_INTEGRATION) private readonly integrationQueue: Queue,
  ) {}

  onModuleInit(): void {
    // Subscribe each event type to its bridge target. Wildcards are
    // deliberately NOT used — the bridge mapping is an explicit allow-list
    // because every bridged event becomes a billable BullMQ job.
    this.eventBus.subscribe(StandardEventType.WorkOrderCreated, (e) => this.onWorkOrderCreated(e));
    this.eventBus.subscribe(StandardEventType.SlaBreached, (e) => this.onSlaBreached(e));
    this.logger.log('Kafka → BullMQ bridge active for: WorkOrderCreated, SlaBreached');
  }

  private async onWorkOrderCreated(event: IntegrationEvent): Promise<void> {
    await this.enqueue('notification.send', event, {
      kind: 'wo_created',
      tenantId: event.tenantId,
      payload: event.payload,
    });
  }

  private async onSlaBreached(event: IntegrationEvent): Promise<void> {
    await this.enqueue(
      'escalation.notify',
      event,
      {
        kind: 'sla_breached',
        tenantId: event.tenantId,
        payload: event.payload,
      },
      { priority: 2 }, // urgent
    );
  }

  private async enqueue(
    jobName: string,
    event: IntegrationEvent,
    data: Record<string, unknown>,
    opts: { priority?: number } = {},
  ): Promise<void> {
    const traceCarrier = injectTraceContext();
    await this.integrationQueue.add(
      jobName,
      { ...data, ...traceCarrier, eventId: event.id, correlationId: event.correlationId },
      {
        // Deterministic jobId: Kafka may re-deliver after a rebalance; BullMQ
        // refuses the duplicate and we keep exactly-once execution. The id has no
        // colon: BullMQ refuses a custom id with colons, except exactly two (kept
        // for old repeatable jobs).
        jobId: `${jobName}-${event.id}`,
        priority: opts.priority ?? 5,
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: { age: 86_400, count: 5_000 },
        removeOnFail: { age: 604_800, count: 1_000 },
      },
    );
  }
}
