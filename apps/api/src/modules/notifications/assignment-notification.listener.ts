import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  EVENT_BUS,
  EventBus,
  InAppNotificationRepository,
  IntegrationEvent,
  NOTIFICATION_REPOSITORY,
  StandardEventType,
} from '@aiopsxpert/domain';
import { buildAssignmentNotification } from '@aiopsxpert/notification';
import { v4 as uuidv4 } from 'uuid';

/**
 * Writes an in-app notification for the assignee whenever a task is assigned
 * or reassigned (AssignmentPerformed, published by assign, reassign and bulk
 * reassign).
 *
 * Event handlers run after the HTTP request, so the request-scoped
 * TenantContext is unavailable: the tenant comes from the event, and the
 * notification is written through the repository directly. Failures are
 * logged and never propagate into the assignment that triggered them.
 */
@Injectable()
export class AssignmentNotificationListener implements OnModuleInit {
  private readonly logger = new Logger(AssignmentNotificationListener.name);

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    @Inject(NOTIFICATION_REPOSITORY) private readonly notificationRepo: InAppNotificationRepository,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe(StandardEventType.AssignmentPerformed, this.onAssignment.bind(this));
  }

  private async onAssignment(event: IntegrationEvent): Promise<void> {
    const notification = buildAssignmentNotification(
      { tenantId: event.tenantId, payload: (event.payload ?? {}) as Record<string, string | undefined> },
      { id: uuidv4(), now: new Date() },
    );
    if (!notification) return;

    try {
      await this.notificationRepo.create(notification);
    } catch (err) {
      this.logger.error(
        `Failed to write assignment notification for task ${String(notification.data?.taskId)} (tenant ${event.tenantId})`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}
