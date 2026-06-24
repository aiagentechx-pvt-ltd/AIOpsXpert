/**
 * Kafka adapter for the EventBus interface.
 *
 * AGENTS.md §Architecture Boundary forbids broker-specific types in the pure
 * `libs/event-bus` library. This adapter sits one layer out and depends only
 * on the broker SDK (`kafkajs`) + the pure shapes exported from
 * `@aiopsxpert/event-bus`. Swap for `libs/event-bus-rabbit`,
 * `libs/event-bus-nats`, etc. without touching the pure lib.
 */

import { Consumer, Kafka, Producer } from 'kafkajs';
import { Clock, createId, systemClock } from '@aiopsxpert/utils';
import {
  EventBus,
  EventHandler,
  IntegrationEvent,
  IntegrationStatus,
  PublishEventInput,
  StandardEventType,
  Subscription,
  compileSubscription,
  eventTopics,
  topicFor,
} from '@aiopsxpert/event-bus';

/**
 * Kafka-backed event bus.
 *
 * Producer: lazy-connected on first `publish`. One producer per process.
 *
 * Consumer: lazy-connected on first `subscribe`. ALL subscriptions for this
 * process share one Kafka consumer in one consumer group (`KAFKA_GROUP_ID`,
 * default `mms-api`). Replicas in the same group balance partitions
 * (at-most-one-consumer-per-partition).
 *
 * Delivery: at-least-once. kafkajs commits offsets after the handler
 * resolves; a throw skips the commit so the message is re-delivered.
 * Handlers MUST be idempotent — see docs/architecture/idempotency.md.
 *
 * Poisoned messages: after `KAFKA_MAX_HANDLER_RETRIES` (default 5)
 * re-deliveries we publish to `<topic>.dlq` and commit so the partition
 * keeps moving.
 */
export class KafkaEventBus implements EventBus {
  private producer?: Producer;
  private consumer?: Consumer;
  private kafka?: Kafka;
  private readonly subscriptions: Subscription[] = [];
  private subscribedTopics = new Set<string>();
  private consumerStartPromise?: Promise<void>;
  private readonly groupId: string;
  private readonly maxHandlerRetries: number;
  private readonly retryCounts = new Map<string, number>();

  constructor(
    private readonly brokers: string[],
    private readonly clientId = 'aiopsxpert',
    private readonly clock: Clock = systemClock,
  ) {
    this.groupId = process.env.KAFKA_GROUP_ID ?? 'mms-api';
    this.maxHandlerRetries = Number(process.env.KAFKA_MAX_HANDLER_RETRIES ?? 5);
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

    const producer = await this.getProducer();
    await producer.send({
      topic: topicFor(input.eventType),
      messages: [
        {
          key: event.correlationId,
          value: JSON.stringify(event),
          headers: {
            tenant_id: event.tenantId,
            correlation_id: event.correlationId,
            event_version: event.eventVersion ?? '1.0.0',
          },
        },
      ],
    });

    return event;
  }

  subscribe(eventType: StandardEventType | string, handler: EventHandler): void {
    const sub = compileSubscription(eventType, handler);
    this.subscriptions.push(sub);

    const newTopics: string[] = [];
    if (!sub.isWildcard) {
      newTopics.push(topicFor(sub.pattern));
    } else if (sub.pattern === '*') {
      newTopics.push(...Object.values(eventTopics));
    } else {
      newTopics.push(...Object.values(eventTopics).filter((t) => t.startsWith(sub.prefix.toLowerCase())));
    }

    // Defer consumer wire-up so a series of subscribe() calls during module
    // init produce ONE consumer attachment instead of one-per-subscription.
    setImmediate(() => {
      void this.ensureConsumer(newTopics);
    });
  }

  private getKafka(): Kafka {
    if (!this.kafka) {
      this.kafka = new Kafka({ clientId: this.clientId, brokers: this.brokers });
    }
    return this.kafka;
  }

  private async getProducer(): Promise<Producer> {
    if (this.producer) return this.producer;
    this.producer = this.getKafka().producer();
    await this.producer.connect();
    return this.producer;
  }

  private async ensureConsumer(newTopics: string[]): Promise<void> {
    if (!this.consumerStartPromise) {
      this.consumerStartPromise = (async () => {
        this.consumer = this.getKafka().consumer({ groupId: this.groupId });
        await this.consumer.connect();
      })();
    }
    await this.consumerStartPromise;
    if (!this.consumer) return;

    const toAdd = newTopics.filter((t) => !this.subscribedTopics.has(t));
    if (toAdd.length === 0) return;
    for (const t of toAdd) this.subscribedTopics.add(t);

    const wasRunning = (this.consumer as unknown as { running?: boolean }).running === true;
    if (wasRunning) {
      await this.consumer.stop();
    }
    await this.consumer.subscribe({ topics: Array.from(this.subscribedTopics), fromBeginning: false });
    await this.consumer.run({
      eachMessage: async ({ topic, message }) => {
        await this.dispatch(topic, message.value?.toString() ?? '');
      },
    });
  }

  private async dispatch(topic: string, raw: string): Promise<void> {
    let event: IntegrationEvent;
    try {
      event = JSON.parse(raw) as IntegrationEvent;
    } catch (err) {
      console.error(`KafkaEventBus: malformed message on ${topic}: ${(err as Error).message}`);
      return;
    }

    const handlers = this.matchSubscribers(String(event.eventType), topic);
    if (handlers.length === 0) return;

    for (const h of handlers) {
      try {
        await h(event);
      } catch (err) {
        const retryKey = `${topic}:${event.id}`;
        const count = (this.retryCounts.get(retryKey) ?? 0) + 1;
        this.retryCounts.set(retryKey, count);
        if (count >= this.maxHandlerRetries) {
          await this.sendToDlq(topic, event, err as Error);
          this.retryCounts.delete(retryKey);
          continue;
        }
        console.warn(`KafkaEventBus: handler failed on ${topic} (attempt ${count}/${this.maxHandlerRetries})`, err);
        throw err; // skip commit → kafkajs re-delivers
      }
    }
    this.retryCounts.delete(`${topic}:${event.id}`);
  }

  private matchSubscribers(eventType: string, topic: string): EventHandler[] {
    return this.subscriptions
      .filter((sub) => {
        if (!sub.isWildcard) return sub.pattern === eventType || topicFor(sub.pattern) === topic;
        if (sub.pattern === '*') return true;
        return eventType.startsWith(sub.prefix) || topic.startsWith(sub.prefix.toLowerCase());
      })
      .map((sub) => sub.handler);
  }

  private async sendToDlq(originalTopic: string, event: IntegrationEvent, err: Error): Promise<void> {
    const producer = await this.getProducer();
    await producer
      .send({
        topic: `${originalTopic}.dlq`,
        messages: [
          {
            key: event.correlationId,
            value: JSON.stringify({ event, error: err.message, deadLetteredAt: this.clock() }),
            headers: {
              tenant_id: event.tenantId,
              correlation_id: event.correlationId,
              original_topic: originalTopic,
            },
          },
        ],
      })
      .catch((sendErr) => {
        console.error(`KafkaEventBus: DLQ publish failed for ${originalTopic}`, sendErr);
      });
    console.error(`KafkaEventBus: ${originalTopic} → DLQ (event=${event.id}): ${err.message}`);
  }

  async disconnect(): Promise<void> {
    const tasks: Promise<unknown>[] = [];
    if (this.consumer) tasks.push(this.consumer.disconnect());
    if (this.producer) tasks.push(this.producer.disconnect());
    await Promise.allSettled(tasks);
  }
}
