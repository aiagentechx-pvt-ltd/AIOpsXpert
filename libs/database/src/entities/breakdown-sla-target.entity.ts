import { Column, Entity, Unique } from 'typeorm';
import { WorkOrderPriority } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'breakdown_sla_target' })
@Unique('UQ_breakdown_sla_target_tenant_priority', ['tenantId', 'priority'])
export class BreakdownSlaTargetEntity extends BaseTenantEntity {
  @Column({ type: 'enum', enum: WorkOrderPriority })
  priority!: WorkOrderPriority;

  @Column({ name: 'response_minutes', type: 'integer' })
  responseMinutes!: number;

  @Column({ name: 'repair_minutes', type: 'integer' })
  repairMinutes!: number;
}
