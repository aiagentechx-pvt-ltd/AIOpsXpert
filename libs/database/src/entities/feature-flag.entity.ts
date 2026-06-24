import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('feature_flags')
export class FeatureFlagEntity extends BaseTenantEntity {
  @Column({ name: 'feature_key' })
  @Index()
  featureKey!: string;

  @Column({ name: 'is_enabled', default: false })
  isEnabled!: boolean;

  @Column({ name: 'enabled_for_percentage', type: 'int', default: 0 })
  enabledForPercentage!: number;

  @Column({ name: 'enabled_for_tenants', type: 'jsonb', default: [] })
  enabledForTenants!: string[];
}
