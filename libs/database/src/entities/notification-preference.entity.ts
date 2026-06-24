import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { NotificationType, NotificationChannel } from '@aiopsxpert/domain';

@Entity('notification_preferences')
export class NotificationPreferenceEntity extends BaseTenantEntity {
  @Column({ name: 'user_id' })
  @Index()
  userId!: string;

  @Column({ type: 'jsonb' })
  preferences!: Record<NotificationType, NotificationChannel[]>;
}
