export * from './domain-event';

import { Clock, createId, systemClock } from '@aiopsxpert/utils';

import { IntegrationEvent, IntegrationStatus, JsonObject, StandardEventType, PublishEventInput, EventBus } from '@aiopsxpert/domain';
export { IntegrationEvent, IntegrationStatus, JsonObject, StandardEventType, PublishEventInput, EventBus };

/**
 * Canonical domain-event-type → broker-topic mapping.
 *
 * Lives in the pure lib (no broker imports) so any adapter (`libs/event-bus-
 * kafka`, future RabbitMQ / NATS adapters, the in-memory bus) can share it.
 */
export const eventTopics: Record<string, string> = {
  [StandardEventType.AssetCreated]: 'asset.created',
  [StandardEventType.DowntimeDetected]: 'downtime.detected',
  [StandardEventType.WorkOrderCreated]: 'workorder.created',
  [StandardEventType.TaskCompleted]: 'task.completed',
  [StandardEventType.AssignmentPerformed]: 'assignment.performed',
  [StandardEventType.SlaBreached]: 'sla.breached',
  [StandardEventType.ShiftUpdated]: 'shift.updated',
  [StandardEventType.QcoPlanned]: 'qco.planned',
  [StandardEventType.TaskEscalated]: 'task.escalated',
  [StandardEventType.ContractCreditEarned]: 'contract.credit.earned',
  [StandardEventType.ContractCreditRecomputed]: 'contract.credit.recomputed',
  [StandardEventType.ContractCreditClaimed]: 'contract.credit.claimed',
  [StandardEventType.ContractCreditApplied]: 'contract.credit.applied',
  [StandardEventType.ContractCreditDisputed]: 'contract.credit.disputed',
  [StandardEventType.ContractCreditVoid]: 'contract.credit.void',
};

export function topicFor(eventType: StandardEventType | string): string {
  return eventTopics[String(eventType)] ?? String(eventType);
}

export type EventHandler = (event: IntegrationEvent) => Promise<void>;

export interface Subscription {
  pattern: string;
  isWildcard: boolean;
  prefix: string;
  handler: EventHandler;
}

/**
 * Helper for adapter implementations — turns a subscribe-pattern into a
 * `Subscription`. Shared with the Kafka adapter so its wildcard semantics
 * match this lib's.
 */
export function compileSubscription(eventType: StandardEventType | string, handler: EventHandler): Subscription {
  const pattern = String(eventType);
  const isWildcard = pattern === '*' || pattern.endsWith('*');
  const prefix = isWildcard ? pattern.replace(/\*$/, '') : pattern;
  return { pattern, isWildcard, prefix, handler };
}

export function matchHandlers(subscriptions: Subscription[], eventType: string): Subscription[] {
  return subscriptions.filter((sub) => {
    if (!sub.isWildcard) return sub.pattern === eventType;
    if (sub.pattern === '*') return true;
    return eventType.startsWith(sub.prefix);
  });
}

export type EventBusErrorLogger = (eventType: string, pattern: string, err: unknown) => void;

/**
 * In-process pub/sub used in dev, tests, and single-replica deploys. Pure
 * — no broker imports, no I/O.
 *
 * Three subscribe forms:
 *   - Exact match: `subscribe('work-order.created', handler)`
 *   - Prefix wildcard: `subscribe('work-order.*', handler)`
 *   - Global wildcard: `subscribe('*', handler)`
 *
 * `onHandlerError` is called when a subscriber throws. Defaults to stderr
 * output. NestJS apps should inject a structured logger (e.g. pino child).
 */
export class InMemoryEventBus implements EventBus {
  private readonly events: IntegrationEvent[] = [];
  private readonly subscriptions: Subscription[] = [];
  private readonly onHandlerError: EventBusErrorLogger;

  constructor(
    private readonly clock: Clock = systemClock,
    onHandlerError?: EventBusErrorLogger,
  ) {
    this.onHandlerError = onHandlerError ?? ((eventType, pattern, err) => {
      process.stderr.write(
        JSON.stringify({
          level: 'error',
          msg: 'InMemoryEventBus handler error',
          eventType,
          pattern,
          err: err instanceof Error ? { message: err.message, stack: err.stack } : String(err),
          time: Date.now(),
        }) + '\n',
      );
    });
  }

  async publish(input: PublishEventInput): Promise<IntegrationEvent> {
    const event: IntegrationEvent = {
      id: createId('evt'),
      tenantId: input.tenantId,
      eventType: input.eventType,
      sourceSystem: input.sourceSystem,
      payload: input.payload,
      correlationId: input.correlationId ?? createId('corr'),
      requestId: input.requestId,
      traceId: input.traceId,
      apiVersion: input.apiVersion,
      eventVersion: input.eventVersion ?? '1.0.0',
      connectorVersion: input.connectorVersion,
      createdAt: this.clock(),
      status: IntegrationStatus.Pending,
    };

    this.events.push(event);

    const matches = matchHandlers(this.subscriptions, String(input.eventType));
    for (const sub of matches) {
      sub.handler(event).catch((err) =>
        this.onHandlerError(String(input.eventType), sub.pattern, err),
      );
    }

    return event;
  }

  subscribe(eventType: StandardEventType | string, handler: EventHandler): void {
    this.subscriptions.push(compileSubscription(eventType, handler));
  }

  list(): IntegrationEvent[] {
    return [...this.events];
  }

  markProcessed(eventId: string): IntegrationEvent {
    const event = this.events.find((item) => item.id === eventId);
    if (!event) {
      throw new Error(`Event ${eventId} not found`);
    }

    event.status = IntegrationStatus.Success;
    event.processedAt = this.clock();
    return event;
  }
}
