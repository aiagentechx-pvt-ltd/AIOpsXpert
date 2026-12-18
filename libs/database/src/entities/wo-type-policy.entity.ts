import { Column, Entity, Unique } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { WorkOrderType } from '@aiopsxpert/domain';

@Entity({ name: 'wo_type_policy' })
@Unique('UQ_wo_type_policy_tenant_type', ['tenantId', 'workOrderType'])
export class WoTypePolicyEntity extends BaseTenantEntity {
  @Column({ name: 'work_order_type', type: 'enum', enum: WorkOrderType })
  workOrderType!: WorkOrderType;

  @Column({ name: 'allow_draft_status', default: false })
  allowDraftStatus!: boolean;

  @Column({ name: 'requires_approval', default: true })
  requiresApproval!: boolean;

  @Column({ name: 'allow_self_accept', default: false })
  allowSelfAccept!: boolean;

  @Column({ name: 'sla_urgency_multiplier', type: 'float', default: 1.0 })
  slaUrgencyMultiplier!: number;

  @Column({ name: 'auto_escalate', default: false })
  autoEscalate!: boolean;

  @Column({ name: 'auto_close_downtime', default: false })
  autoCloseDowntime!: boolean;

  @Column({ name: 'requires_completion_photo', default: false })
  requiresCompletionPhoto!: boolean;

  @Column({ name: 'requires_breakdown_reason', default: false })
  requiresBreakdownReason!: boolean;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
