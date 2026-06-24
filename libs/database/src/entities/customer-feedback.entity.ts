import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { FeedbackType } from '@aiopsxpert/domain';

@Entity('customer_feedback')
export class CustomerFeedbackEntity extends BaseTenantEntity {
  @Column({ name: 'user_id' })
  @Index()
  userId!: string;

  @Column({ type: 'enum', enum: FeedbackType })
  type!: FeedbackType;

  @Column({ type: 'int', nullable: true })
  score?: number;

  @Column({ type: 'text', nullable: true })
  message?: string;

  @Column({ nullable: true })
  page?: string;
}
