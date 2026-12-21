import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'breakdown_reason' })
// The migration owns UQ_breakdown_reason_tenant_name on (tenant_id, lower(name)): @Index cannot express lower().
@Index('UQ_breakdown_reason_tenant_name', { synchronize: false })
export class BreakdownReasonEntity extends BaseTenantEntity {
  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
