import { describe, expect, it, vi } from 'vitest';
import { InMemoryEventBus } from '@aiopsxpert/event-bus';
import { NotificationType, StandardEventType } from '@aiopsxpert/domain';
import { AssignmentNotificationListener } from './assignment-notification.listener';

/**
 * Exercises the real in-memory event bus: an AssignmentPerformed event must
 * write an in-app notification for the assignee, in the event's tenant (event
 * handlers run outside any HTTP request, so no request-scoped context exists).
 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(create = vi.fn(async (n: unknown) => n)) {
  const bus = new InMemoryEventBus();
  const listener = new AssignmentNotificationListener(bus as any, { create } as any);
  listener.onModuleInit();
  return { bus, create };
}

describe('AssignmentNotificationListener', () => {
  it('writes an in-app notification for the assignee in the event tenant', async () => {
    const { bus, create } = setup();

    await bus.publish({
      tenantId: 'tenant-1',
      eventType: StandardEventType.AssignmentPerformed,
      sourceSystem: 'Internal',
      payload: { taskId: 't-1', workOrderId: 'wo-1', selectedUserId: 'iam-user-1', taskName: 'Replace belt', workOrderTitle: 'Loom 4' },
    });
    await settle();

    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toMatchObject({
      tenantId: 'tenant-1',
      recipientUserId: 'iam-user-1',
      type: NotificationType.Assignment,
      body: 'Replace belt — Loom 4',
    });
  });

  it('records reassignments with the reassignment type', async () => {
    const { bus, create } = setup();

    await bus.publish({
      tenantId: 'tenant-1',
      eventType: StandardEventType.AssignmentPerformed,
      sourceSystem: 'Internal',
      payload: { taskId: 't-1', workOrderId: 'wo-1', selectedUserId: 'u-2', cause: 'unable_to_fix' },
    });
    await settle();

    expect(create.mock.calls[0][0]).toMatchObject({ type: NotificationType.Reassignment, recipientUserId: 'u-2' });
  });

  it('skips events without a recipient and survives repository failures', async () => {
    const create = vi.fn(async () => { throw new Error('db down'); });
    const { bus } = setup(create);

    await bus.publish({ tenantId: 'tenant-1', eventType: StandardEventType.AssignmentPerformed, sourceSystem: 'Internal', payload: { taskId: 't-1' } });
    await bus.publish({ tenantId: 'tenant-1', eventType: StandardEventType.AssignmentPerformed, sourceSystem: 'Internal', payload: { taskId: 't-2', workOrderId: 'wo', selectedUserId: 'u' } });
    await settle();

    expect(create).toHaveBeenCalledTimes(1);
  });
});
