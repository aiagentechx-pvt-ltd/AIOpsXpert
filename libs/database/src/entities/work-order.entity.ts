import { Column, Entity, Index, VersionColumn } from 'typeorm';
import { WorkOrderPriority, WorkOrderStatus, WorkOrderType, PmRequiredPart } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'work_order' })
@Index('IDX_work_order_tenant_type_created', ['tenantId', 'type', 'createdAt'])
export class WorkOrderEntity extends BaseTenantEntity {

  @Column({ nullable: true })
  title?: string;

  @Column({ name: 'site_id' })
  @Index()
  siteId!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'enum', enum: WorkOrderType })
  type!: WorkOrderType;

  @Column({ type: 'enum', enum: WorkOrderPriority })
  priority!: WorkOrderPriority;

  @Column({ type: 'enum', enum: WorkOrderStatus, default: WorkOrderStatus.Created })
  status!: WorkOrderStatus;

  @Column({ name: 'created_by', nullable: true })
  declare createdBy?: string;

  @Column({ name: 'assigned_at', type: 'timestamptz', nullable: true })
  assignedAt?: Date;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'reopened_at', type: 'timestamptz', nullable: true })
  reopenedAt?: Date;

  @Column({ name: 'reassignment_count', default: 0 })
  reassignmentCount!: number;

  @Column({ name: 'progress_percentage', default: 0 })
  progressPercentage!: number;

  @Column({ name: 'completion_remarks', type: 'text', nullable: true })
  completionRemarks?: string;

  @Column({ name: 'actual_breakdown_reason', nullable: true })
  actualBreakdownReason?: string;

  @Column({ name: 'breakdown_reason_id', type: 'uuid', nullable: true })
  breakdownReasonId?: string | null;

  @Column({ name: 'completion_photo_urls', type: 'jsonb', nullable: true })
  completionPhotoUrls?: string[];

  @Column({ name: 'review_rating', type: 'int', nullable: true })
  reviewRating?: number;

  @Column({ name: 'review_comment', type: 'text', nullable: true })
  reviewComment?: string;

  @Column({ name: 'reviewed_by', nullable: true })
  reviewedBy?: string;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt?: Date;

  @Column({ name: 'required_parts', type: 'jsonb', nullable: true })
  requiredParts?: PmRequiredPart[];

}

@Entity({ name: 'work_order_asset' })
@Index('IDX_work_order_asset_tenant_work_order', ['tenantId', 'workOrderId'])
export class WorkOrderAssetEntity extends BaseTenantEntity {


  @Column({ name: 'work_order_id' })
  workOrderId!: string;

  @Column({ name: 'asset_id' })
  assetId!: string;
}

@Entity({ name: 'work_order_history' })
export class WorkOrderHistoryEntity extends BaseTenantEntity {


  @Column({ name: 'work_order_id' })
  workOrderId!: string;

  @Column({ name: 'event_type' })
  eventType!: string;

  @Column({ name: 'from_user_id', nullable: true })
  fromUserId?: string;

  @Column({ name: 'to_user_id', nullable: true })
  toUserId?: string;

  @Column({ nullable: true })
  reason?: string;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;
}
