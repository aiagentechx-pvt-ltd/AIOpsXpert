import { Injectable, Inject } from '@nestjs/common';
import { 
  NOTIFICATION_REPOSITORY,
  InAppNotificationRepository,
  NotificationStatus,
  NotificationType,
  NotificationChannel,
  Notification as DomainNotification,
  TenantContext
} from '@aiopsxpert/domain';
import { InMemoryEventBus } from '@aiopsxpert/event-bus';
import { EVENT_BUS } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class NotificationService {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notificationRepo: InAppNotificationRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: InMemoryEventBus,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  private get userId(): string {
    return this.tenantContext.userId ?? '';
  }

  async listNotifications(): Promise<DomainNotification[]> {
    return this.notificationRepo.findUnreadByUser(this.tenantId, this.userId);
  }

  async countUnread(): Promise<number> {
    return this.notificationRepo.countUnread(this.tenantId, this.userId);
  }

  async markAsRead(id: string): Promise<void> {
    return this.notificationRepo.markAsRead(this.tenantId, id);
  }

  async markAllAsRead(): Promise<void> {
    return this.notificationRepo.markAllAsRead(this.tenantId, this.userId);
  }

  async sendNotification(data: {
    recipientUserId: string;
    title: string;
    body: string;
    type: NotificationType;
    channel?: NotificationChannel;
    metadata?: Record<string, unknown>;
  }): Promise<DomainNotification> {
    const tenantId = this.tenantId;
    const notification: DomainNotification = {
      id: uuidv4(),
      tenantId,
      recipientUserId: data.recipientUserId,
      channel: data.channel ?? NotificationChannel.InApp,
      type: data.type,
      title: data.title,
      body: data.body,
      data: data.metadata as any,
      status: NotificationStatus.Pending
    };

    const saved = await this.notificationRepo.create(notification);

    // Publish event so other consumers (WebSocket, Push) can react
    await this.eventBus.publish({
      tenantId,
      eventType: 'notification.sent',
      sourceSystem: 'notification-service',
      payload: { notificationId: saved.id, recipientUserId: saved.recipientUserId, type: saved.type }
    });

    return saved;
  }
}
