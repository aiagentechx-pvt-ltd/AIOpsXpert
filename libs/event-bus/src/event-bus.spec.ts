import { describe, expect, it } from 'vitest';
import { StandardEventType } from '@aiopsxpert/domain';
import { InMemoryEventBus, eventTopics, topicFor } from './index';

describe('InMemoryEventBus', () => {
  it('persists events with correlation and tenant trace fields', async () => {
    const bus = new InMemoryEventBus(() => new Date('2026-04-30T10:00:00.000Z'));
    const event = await bus.publish({
      tenantId: 'tenant_a',
      eventType: StandardEventType.WorkOrderCreated,
      sourceSystem: 'Internal',
      payload: { workOrderId: 'wo_1' },
      correlationId: 'corr_1'
    });

    expect(event.correlationId).toBe('corr_1');
    expect(event.tenantId).toBe('tenant_a');
    expect(bus.list()).toHaveLength(1);
    expect(eventTopics[StandardEventType.WorkOrderCreated]).toBe('workorder.created');
  });

  it('matches exact-event subscriptions', async () => {
    const bus = new InMemoryEventBus();
    let received = 0;
    bus.subscribe('work-order.created', async () => {
      received += 1;
    });
    await bus.publish({ tenantId: 't', eventType: 'work-order.created', sourceSystem: 'Internal', payload: {} });
    await bus.publish({ tenantId: 't', eventType: 'work-order.assigned', sourceSystem: 'Internal', payload: {} });
    expect(received).toBe(1);
  });

  it('matches prefix wildcard subscriptions', async () => {
    const bus = new InMemoryEventBus();
    const seen: string[] = [];
    bus.subscribe('work-order.*', async (e) => {
      seen.push(String(e.eventType));
    });
    await bus.publish({ tenantId: 't', eventType: 'work-order.created', sourceSystem: 'Internal', payload: {} });
    await bus.publish({ tenantId: 't', eventType: 'work-order.assigned', sourceSystem: 'Internal', payload: {} });
    await bus.publish({ tenantId: 't', eventType: 'audit.recorded', sourceSystem: 'Internal', payload: {} });
    expect(seen).toEqual(['work-order.created', 'work-order.assigned']);
  });

  it('matches global wildcard subscriptions', async () => {
    const bus = new InMemoryEventBus();
    let received = 0;
    bus.subscribe('*', async () => {
      received += 1;
    });
    await bus.publish({ tenantId: 't', eventType: 'work-order.created', sourceSystem: 'Internal', payload: {} });
    await bus.publish({ tenantId: 't', eventType: 'task.completed', sourceSystem: 'Internal', payload: {} });
    expect(received).toBe(2);
  });
});

describe('topicFor', () => {
  it('maps known event types to canonical topic names', () => {
    expect(topicFor(StandardEventType.WorkOrderCreated)).toBe('workorder.created');
    expect(topicFor(StandardEventType.SlaBreached)).toBe('sla.breached');
    expect(topicFor(StandardEventType.TaskCompleted)).toBe('task.completed');
  });

  it('falls back to the raw event-type string for unknown types', () => {
    expect(topicFor('custom.extension.event')).toBe('custom.extension.event');
  });
});
