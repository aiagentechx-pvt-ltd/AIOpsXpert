import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { HealthRiskBand, AssetHealthComponent } from '@aiopsxpert/domain';

@Entity('asset_health_scores')
// The migration owns IDX_asset_health_tenant_asset_computed on (tenant_id, asset_id, computed_at DESC): @Index cannot express a descending column.
@Index('IDX_asset_health_tenant_asset_computed', { synchronize: false })
@Index('IDX_asset_health_risk_band', ['tenantId', 'riskBand'])
export class AssetHealthScoreEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'score', type: 'int' })
  score!: number;

  @Column({ name: 'risk_band', type: 'varchar', length: 10, default: 'green' })
  riskBand!: HealthRiskBand;

  @Column({ name: 'components', type: 'jsonb' })
  components!: AssetHealthComponent[];

  @Column({ name: 'computed_at', type: 'timestamptz' })
  computedAt!: Date;

  @Column({ name: 'valid_until', type: 'timestamptz' })
  validUntil!: Date;

  @Column({ name: 'model_version', type: 'varchar', length: 20, default: '1.0' })
  modelVersion!: string;

  // Keep backward compat with original column
  @Column({ name: 'last_calculated_at', type: 'timestamptz', nullable: true })
  lastCalculatedAt?: Date;
}
