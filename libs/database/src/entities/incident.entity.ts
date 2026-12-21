import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { IncidentStatus, WorkOrderPriority } from '@aiopsxpert/domain';

@Entity({ name: 'incidents' })
@Index('IDX_incidents_tenant_status', ['tenantId', 'status'])
@Index('IDX_incidents_tenant_triggered_at', ['tenantId', 'triggeredAt'])
// The migration owns IDX_incidents_affected_asset_ids_gin on GIN (affected_asset_ids jsonb_path_ops): @Index cannot express a GIN index.
@Index('IDX_incidents_affected_asset_ids_gin', { synchronize: false })
export class IncidentEntity extends BaseTenantTimestamptzEntity {
  @Column()
  title!: string;

  @Column({ nullable: true, type: 'text' })
  description?: string;

  @Column({ type: 'varchar', length: 30, default: 'triggered' })
  status!: IncidentStatus;

  @Column({ type: 'varchar', length: 20, default: WorkOrderPriority.Medium })
  priority!: WorkOrderPriority;

  @Column({ name: 'commander_id', nullable: true })
  commanderId?: string;

  @Column({ name: 'affected_asset_ids', type: 'jsonb', default: '[]' })
  affectedAssetIds!: string[];

  @Column({ name: 'linked_work_order_ids', type: 'jsonb', default: '[]' })
  linkedWorkOrderIds!: string[];

  @Column({ name: 'linked_escalation_rule_id', nullable: true })
  linkedEscalationRuleId?: string;

  @Column({ name: 'stakeholder_ids', type: 'jsonb', default: '[]' })
  stakeholderIds!: string[];

  @Column({ name: 'triggered_at', type: 'timestamptz' })
  triggeredAt!: Date;

  @Column({ name: 'acknowledged_at', type: 'timestamptz', nullable: true })
  acknowledgedAt?: Date;

  @Column({ name: 'acknowledged_by', nullable: true })
  acknowledgedBy?: string;

  @Column({ name: 'dispatched_at', type: 'timestamptz', nullable: true })
  dispatchedAt?: Date;

  @Column({ name: 'contained_at', type: 'timestamptz', nullable: true })
  containedAt?: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt?: Date;

  @Column({ name: 'resolved_by', nullable: true })
  resolvedBy?: string;

  @Column({ name: 'resolution_summary', nullable: true, type: 'text' })
  resolutionSummary?: string;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt?: Date;

  @Column({ name: 'reviewed_by', nullable: true })
  reviewedBy?: string;

  @Column({ name: 'post_incident_notes', nullable: true, type: 'text' })
  postIncidentNotes?: string;
}
