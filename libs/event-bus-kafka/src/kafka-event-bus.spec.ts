import { describe, expect, it, vi, beforeEach } from 'vitest';
import { KafkaEventBus } from './index';

vi.mock('kafkajs', () => {
  const mockProducer = {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    send: vi.fn().mockResolvedValue(undefined),
  };
  const mockConsumer = {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    subscribe: vi.fn().mockResolvedValue(undefined),
    run: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn().mockResolvedValue(undefined),
  };
  const mockKafka = {
    producer: vi.fn().mockReturnValue(mockProducer),
    consumer: vi.fn().mockReturnValue(mockConsumer),
  };
  return { Kafka: vi.fn().mockReturnValue(mockKafka) };
});

describe('KafkaEventBus', () => {
  let bus: KafkaEventBus;
  const clock = () => new Date('2026-01-01T00:00:00Z');

  beforeEach(() => {
    vi.clearAllMocks();
    bus = new KafkaEventBus(['localhost:9092'], 'test-client', clock);
  });

  it('publishes an event and returns an IntegrationEvent with an id', async () => {
    const event = await bus.publish({
      tenantId: 't1',
      eventType: 'WorkOrder.Created',
      sourceSystem: 'api',
      payload: { workOrderId: 'wo-1' },
    });
    expect(event.id).toMatch(/^evt_/);
    expect(event.tenantId).toBe('t1');
    expect(event.eventType).toBe('WorkOrder.Created');
    expect(event.createdAt).toEqual(clock());
  });

  it('assigns a correlationId when not provided', async () => {
    const event = await bus.publish({
      tenantId: 't1',
      eventType: 'WorkOrder.Created',
      sourceSystem: 'api',
      payload: {},
    });
    expect(event.correlationId).toBeTruthy();
  });

  it('preserves a provided correlationId', async () => {
    const event = await bus.publish({
      tenantId: 't1',
      eventType: 'WorkOrder.Created',
      sourceSystem: 'api',
      payload: {},
      correlationId: 'corr-explicit',
    });
    expect(event.correlationId).toBe('corr-explicit');
  });

  it('registers a subscriber without throwing', () => {
    expect(() => bus.subscribe('WorkOrder.Created', async () => {})).not.toThrow();
  });

  it('disconnects cleanly', async () => {
    await bus.publish({ tenantId: 't1', eventType: 'WorkOrder.Created', sourceSystem: 'api', payload: {} });
    await expect(bus.disconnect()).resolves.toBeUndefined();
  });
});
