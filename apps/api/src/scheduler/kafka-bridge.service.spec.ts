import { describe, expect, it, vi } from 'vitest';
import { KafkaBridgeService } from './kafka-bridge.service';
import { StandardEventType } from '@aiopsxpert/domain';
import type { Queue } from 'bullmq';

function makeQueue() {
  return {
    add: vi.fn().mockResolvedValue({ id: 'job_1' }),
  } as unknown as Queue;
}

function makeBus() {
  const handlers = new Map<string, (e: unknown) => Promise<void>>();
  return {
    handlers,
    subscribe: vi.fn((eventType: string, handler: (e: unknown) => Promise<void>) => {
      handlers.set(eventType, handler);
    }),
    async publish(event: unknown) {
      const e = event as { eventType: string };
      const h = handlers.get(e.eventType);
      if (h) await h(event);
    },
    async fire(eventType: string, event: unknown) {
      const h = handlers.get(eventType);
      if (!h) throw new Error(`no handler for ${eventType}`);
      await h(event);
    },
  };
}

describe('KafkaBridgeService', () => {
  it('subscribes to WorkOrderCreated and SlaBreached on init', () => {
    const bus = makeBus();
    const queue = makeQueue();
    const bridge = new KafkaBridgeService(bus as never, queue);
    bridge.onModuleInit();
    expect(bus.subscribe).toHaveBeenCalledTimes(2);
    expect(bus.handlers.has(StandardEventType.WorkOrderCreated)).toBe(true);
    expect(bus.handlers.has(StandardEventType.SlaBreached)).toBe(true);
  });

  it('enqueues notification.send for WorkOrderCreated with a deterministic jobId', async () => {
    const bus = makeBus();
    const queue = makeQueue();
    new KafkaBridgeService(bus as never, queue).onModuleInit();
    await bus.fire(StandardEventType.WorkOrderCreated, {
      id: 'evt_abc',
      tenantId: 't1',
      eventType: StandardEventType.WorkOrderCreated,
      correlationId: 'corr_1',
      payload: { workOrderId: 'wo_1' },
    });
    expect(queue.add).toHaveBeenCalledOnce();
    const [name, data, opts] = (queue.add as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(name).toBe('notification.send');
    expect((data as { kind: string }).kind).toBe('wo_created');
    expect((opts as { jobId: string }).jobId).toBe('notification.send:evt_abc');
  });

  it('re-delivery of the same event produces the same jobId (BullMQ dedupes)', async () => {
    const bus = makeBus();
    const queue = makeQueue();
    new KafkaBridgeService(bus as never, queue).onModuleInit();
    const event = {
      id: 'evt_same',
      tenantId: 't1',
      eventType: StandardEventType.WorkOrderCreated,
      correlationId: 'corr_2',
      payload: {},
    };
    await bus.fire(StandardEventType.WorkOrderCreated, event);
    await bus.fire(StandardEventType.WorkOrderCreated, event);
    const calls = (queue.add as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    expect(calls).toHaveLength(2);
    const ids = calls.map((c) => (c[2] as { jobId: string }).jobId);
    expect(ids[0]).toBe(ids[1]);
  });

  it('SlaBreached uses elevated priority (2)', async () => {
    const bus = makeBus();
    const queue = makeQueue();
    new KafkaBridgeService(bus as never, queue).onModuleInit();
    await bus.fire(StandardEventType.SlaBreached, {
      id: 'evt_sla',
      tenantId: 't1',
      eventType: StandardEventType.SlaBreached,
      correlationId: 'corr_3',
      payload: { taskId: 't_1' },
    });
    const [name, , opts] = (queue.add as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(name).toBe('escalation.notify');
    expect((opts as { priority: number }).priority).toBe(2);
  });
});
