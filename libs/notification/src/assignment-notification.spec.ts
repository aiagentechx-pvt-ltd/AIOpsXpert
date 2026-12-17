import { describe, expect, it } from 'vitest';
import { NotificationChannel, NotificationStatus, NotificationType } from '@aiopsxpert/domain';
import { buildAssignmentNotification } from './assignment-notification';

/**
 * Regression: AssignmentPerformed only triggered a WhatsApp message that needed
 * a phone number the event never carried, so assignees got nothing — no
 * in-app notification was ever written.
 */
describe('buildAssignmentNotification', () => {
  const event = {
    tenantId: 'tenant-1',
    payload: {
      taskId: 'task-1',
      workOrderId: 'wo-1',
      selectedUserId: 'iam-user-1',
      taskName: 'Replace belt',
      workOrderTitle: 'Loom 4 breakdown',
      assetId: 'asset-1',
    },
  };
  const now = new Date('2026-12-17T08:00:00.000Z');

  it('builds an unread in-app notification for the assignee, in the event tenant', () => {
    expect(buildAssignmentNotification(event, { id: 'n-1', now })).toEqual({
      id: 'n-1',
      tenantId: 'tenant-1',
      recipientUserId: 'iam-user-1',
      channel: NotificationChannel.InApp,
      type: NotificationType.Assignment,
      title: 'New task assigned',
      body: 'Replace belt — Loom 4 breakdown',
      data: { taskId: 'task-1', workOrderId: 'wo-1', assetId: 'asset-1' },
      status: NotificationStatus.Pending,
      sentAt: now,
    });
  });

  it('marks it a reassignment when the event carries a cause', () => {
    const result = buildAssignmentNotification(
      { ...event, payload: { ...event.payload, cause: 'unable_to_fix' } },
      { id: 'n-2', now },
    );

    expect(result?.type).toBe(NotificationType.Reassignment);
    expect(result?.title).toBe('Task reassigned to you');
  });

  it('still produces a readable body when names are missing', () => {
    const result = buildAssignmentNotification(
      { tenantId: 'tenant-1', payload: { taskId: 'task-1', workOrderId: 'wo-1', selectedUserId: 'u' } },
      { id: 'n-3', now },
    );

    expect(result?.body).toBe('A task on work order wo-1 is waiting for you.');
  });

  it('returns null without a tenant or recipient', () => {
    expect(buildAssignmentNotification({ ...event, tenantId: '' }, { id: 'x', now })).toBeNull();
    expect(
      buildAssignmentNotification({ ...event, payload: { ...event.payload, selectedUserId: undefined } }, { id: 'x', now }),
    ).toBeNull();
  });
});
