import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { WorkRequestStatus, WorkRequestCategory } from '@aiopsxpert/domain';

@Entity('work_requests')
export class WorkRequestEntity extends BaseTenantEntity {
  @Column()
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'requested_by' })
  requestedBy!: string;

  @Column({ name: 'requested_at', type: 'timestamp' })
  requestedAt!: Date;

  @Column({ type: 'enum', enum: ['low', 'medium', 'high'] })
  priority!: 'low' | 'medium' | 'high';

  @Column({ type: 'enum', enum: WorkRequestStatus, default: WorkRequestStatus.Submitted })
  status!: WorkRequestStatus;

  @Column({ name: 'asset_id', nullable: true, type: 'uuid' })
  @Index()
  assetId?: string;

  @Column({ name: 'site_id', type: 'uuid' })
  @Index()
  siteId!: string;

  @Column({ name: 'photo_urls', type: 'jsonb', default: [] })
  photoUrls!: string[];

  @Column({ type: 'enum', enum: WorkRequestCategory })
  category!: WorkRequestCategory;

  @Column({ name: 'converted_work_order_id', nullable: true, type: 'uuid' })
  convertedWorkOrderId?: string;

  @Column({ name: 'rejected_reason', nullable: true, type: 'text' })
  rejectedReason?: string;

  @Column({ name: 'responded_at', nullable: true, type: 'timestamp' })
  respondedAt?: Date;

  @Column({ name: 'responded_by', nullable: true })
  respondedBy?: string;
}
