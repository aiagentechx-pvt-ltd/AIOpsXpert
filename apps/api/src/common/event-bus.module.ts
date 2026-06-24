import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import { EVENT_BUS, EventBus } from '@aiopsxpert/domain';
import { InMemoryEventBus } from '@aiopsxpert/event-bus';
import { KafkaEventBus } from '@aiopsxpert/event-bus-kafka';

/**
 * Provides a single shared EventBus instance across every NestJS module.
 *
 * Without `@Global()`, sub-modules (IoT, Audit, Automations, Notifications) each create
 * their own bus instance and subscriptions silently fail to cross module boundaries —
 * which is why the IoT module previously shipped with a hand-rolled MockEventBus.
 *
 * Selects Kafka in production when `KAFKA_BROKERS` is set, otherwise an in-memory bus
 * (correct for single-process dev, tests, and small-deploy SMB tenants).
 *
 * Shutdown: `OnApplicationShutdown` hook drains the Kafka producer + consumer so the
 * pod's `terminationGracePeriodSeconds` window does not get spent on broker timeouts.
 */
@Global()
@Module({
  providers: [
    {
      provide: EVENT_BUS,
      useFactory: () => {
        const brokers = process.env.KAFKA_BROKERS;
        if (brokers) {
          return new KafkaEventBus(brokers.split(',').map((s) => s.trim()));
        }
        const logger = new Logger('InMemoryEventBus');
        return new InMemoryEventBus(undefined, (eventType, pattern, err) => {
          logger.error(
            `[event=${eventType} pattern=${pattern}] ${err instanceof Error ? err.message : String(err)}`,
            err instanceof Error ? err.stack : undefined,
          );
        });
      },
    },
  ],
  exports: [EVENT_BUS],
})
export class EventBusModule implements OnApplicationShutdown {
  constructor(@Inject(EVENT_BUS) private readonly bus: EventBus) {}

  async onApplicationShutdown(): Promise<void> {
    if ('disconnect' in this.bus && typeof (this.bus as { disconnect: () => Promise<void> }).disconnect === 'function') {
      await (this.bus as { disconnect: () => Promise<void> }).disconnect();
    }
  }
}
