import { Notification, NotificationPreferences } from './interfaces';

export interface InAppNotificationRepository {
  create(notification: Notification): Promise<Notification>;
  findUnreadByUser(tenantId: string, userId: string): Promise<Notification[]>;
  markAsRead(tenantId: string, id: string): Promise<void>;
  markAllAsRead(tenantId: string, userId: string): Promise<void>;
  countUnread(tenantId: string, userId: string): Promise<number>;

  // Preferences
  getPreferences(tenantId: string, userId: string): Promise<NotificationPreferences | null>;
  upsertPreferences(preferences: NotificationPreferences): Promise<NotificationPreferences>;
}
