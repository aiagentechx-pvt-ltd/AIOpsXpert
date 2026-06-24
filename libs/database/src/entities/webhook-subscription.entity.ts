import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('webhook_subscriptions')
export class WebhookSubscriptionEntity extends BaseTenantEntity {
  @Column({ type: 'text' })
  url!: string;

  @Column({ name: 'event_types', type: 'jsonb' })
  eventTypes!: string[];

  @Column({ type: 'varchar', length: 256 })
  secret!: string;

  @Column({ nullable: true, type: 'text' })
  description?: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @Column({ name: 'last_delivered_at', nullable: true, type: 'timestamp' })
  lastDeliveredAt?: Date;

  @Column({ name: 'failure_count', default: 0 })
  failureCount!: number;
}
