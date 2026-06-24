import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { NotificationChannel, NotificationType, NotificationStatus, JsonObject } from '@aiopsxpert/domain';

@Entity('notifications')
export class NotificationEntity extends BaseTenantEntity {
  @Column({ name: 'recipient_user_id' })
  @Index()
  recipientUserId!: string;

  @Column({ type: 'enum', enum: NotificationChannel })
  channel!: NotificationChannel;

  @Column({ type: 'enum', enum: NotificationType })
  @Index()
  type!: NotificationType;

  @Column()
  title!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'jsonb', nullable: true })
  data?: JsonObject;

  @Column({ type: 'enum', enum: NotificationStatus, default: NotificationStatus.Pending })
  status!: NotificationStatus;

  @Column({ name: 'sent_at', nullable: true, type: 'timestamp' })
  sentAt?: Date;

  @Column({ name: 'read_at', nullable: true, type: 'timestamp' })
  readAt?: Date;
}
