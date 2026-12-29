import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('asset_risk_scores')
export class AssetRiskScoreEntity extends BaseTenantEntity {
  @Index()
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'probability_of_failure', type: 'decimal', precision: 5, scale: 4 })
  probabilityOfFailure!: number;

  @Column({ name: 'estimated_time_until_failure_hours', type: 'int', nullable: true })
  estimatedTimeUntilFailureHours?: number | null;

  @Column({ name: 'criticality_score', type: 'int' })
  criticalityScore!: number;

  @Column({ name: 'total_risk_score', type: 'decimal', precision: 10, scale: 2 })
  totalRiskScore!: number;
}
