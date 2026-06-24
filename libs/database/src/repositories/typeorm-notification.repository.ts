import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification, NotificationPreferences, InAppNotificationRepository, NotificationStatus } from '@aiopsxpert/domain';
import { NotificationEntity } from '../entities/notification.entity';
import { NotificationPreferenceEntity } from '../entities/notification-preference.entity';

@Injectable()
export class TypeOrmNotificationRepository implements InAppNotificationRepository {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notificationRepository: Repository<NotificationEntity>,
    @InjectRepository(NotificationPreferenceEntity)
    private readonly preferenceRepository: Repository<NotificationPreferenceEntity>
  ) {}

  private mapToDomain(entity: NotificationEntity): Notification {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      recipientUserId: entity.recipientUserId,
      channel: entity.channel,
      type: entity.type,
      title: entity.title,
      body: entity.body,
      data: entity.data,
      status: entity.status,
      sentAt: entity.sentAt,
      readAt: entity.readAt,
    };
  }

  async create(notification: Notification): Promise<Notification> {
    const entity = this.notificationRepository.create(notification);
    const saved = await this.notificationRepository.save(entity);
    return this.mapToDomain(saved);
  }

  async findUnreadByUser(tenantId: string, userId: string): Promise<Notification[]> {
    const entities = await this.notificationRepository.find({
      where: { 
        tenantId, 
        recipientUserId: userId, 
        status: NotificationStatus.Pending // Or mapping Sent/Delivered but not Read
      },
      order: { createdAt: 'DESC' }
    });
    return entities.map(e => this.mapToDomain(e));
  }

  async markAsRead(tenantId: string, id: string): Promise<void> {
    await this.notificationRepository.update(
      { id, tenantId },
      { status: NotificationStatus.Read, readAt: new Date() }
    );
  }

  async markAllAsRead(tenantId: string, userId: string): Promise<void> {
    await this.notificationRepository.update(
      { tenantId, recipientUserId: userId, status: NotificationStatus.Pending },
      { status: NotificationStatus.Read, readAt: new Date() }
    );
  }

  async countUnread(tenantId: string, userId: string): Promise<number> {
    return this.notificationRepository.count({
      where: { tenantId, recipientUserId: userId, status: NotificationStatus.Pending }
    });
  }

  async getPreferences(tenantId: string, userId: string): Promise<NotificationPreferences | null> {
    const entity = await this.preferenceRepository.findOne({ where: { tenantId, userId } });
    if (!entity) return null;
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      userId: entity.userId,
      preferences: entity.preferences,
    };
  }

  async upsertPreferences(preferences: NotificationPreferences): Promise<NotificationPreferences> {
    const existing = await this.preferenceRepository.findOne({ 
      where: { tenantId: preferences.tenantId, userId: preferences.userId } 
    });
    
    if (existing) {
      await this.preferenceRepository.update(existing.id, { preferences: preferences.preferences });
      return { ...preferences, id: existing.id };
    } else {
      const entity = this.preferenceRepository.create(preferences);
      const saved = await this.preferenceRepository.save(entity);
      return {
        id: saved.id,
        tenantId: saved.tenantId,
        userId: saved.userId,
        preferences: saved.preferences,
      };
    }
  }
}
