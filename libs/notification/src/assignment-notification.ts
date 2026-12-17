import { Notification, NotificationChannel, NotificationStatus, NotificationType } from '@aiopsxpert/domain';

/**
 * In-app notification for an AssignmentPerformed event.
 *
 * The event is published by work-order assignment, reassignment and bulk
 * reassignment. `selectedUserId` is the assignee's IAM user id (workforce users
 * are keyed by it), which is what the notification list filters on. A `cause`
 * is only present on reassignment.
 */
export interface AssignmentEventLike {
  tenantId: string;
  payload: {
    taskId?: string;
    workOrderId?: string;
    selectedUserId?: string;
    cause?: string;
    taskName?: string;
    workOrderTitle?: string;
    assetId?: string;
  };
}

export function buildAssignmentNotification(
  event: AssignmentEventLike,
  options: { id: string; now: Date },
): Notification | null {
  const { payload } = event;
  if (!event.tenantId || !payload?.selectedUserId) return null;

  const isReassignment = Boolean(payload.cause);
  const names = [payload.taskName, payload.workOrderTitle].filter(Boolean);
  const body = names.length > 0
    ? names.join(' — ')
    : `A task on work order ${payload.workOrderId ?? ''} is waiting for you.`.replace('  ', ' ');

  return {
    id: options.id,
    tenantId: event.tenantId,
    recipientUserId: payload.selectedUserId,
    channel: NotificationChannel.InApp,
    type: isReassignment ? NotificationType.Reassignment : NotificationType.Assignment,
    title: isReassignment ? 'Task reassigned to you' : 'New task assigned',
    body,
    data: {
      taskId: payload.taskId ?? null,
      workOrderId: payload.workOrderId ?? null,
      ...(payload.assetId ? { assetId: payload.assetId } : {}),
    },
    status: NotificationStatus.Pending,
    sentAt: options.now,
  };
}
