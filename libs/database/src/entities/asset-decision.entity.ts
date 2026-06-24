import { Column, Entity, Index } from 'typeorm';
import { AssetDecisionType } from '@aiopsxpert/domain';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'asset_decisions' })
@Index(['tenantId', 'assetId'])
export class AssetDecisionEntity extends BaseTenantEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'decision_type', type: 'enum', enum: AssetDecisionType })
  decisionType!: AssetDecisionType;

  @Column({ name: 'root_cause_analysis', type: 'text' })
  rootCauseAnalysis!: string;

  @Column({ name: 'failure_mode', type: 'varchar', nullable: true })
  failureMode?: string;

  @Column({ type: 'text', nullable: true })
  recommendations?: string;

  @Column({ name: 'salvage_value', type: 'decimal', precision: 12, scale: 2, nullable: true })
  salvageValue?: number;

  @Column({ name: 'disposal_cost', type: 'decimal', precision: 12, scale: 2, nullable: true })
  disposalCost?: number;

  @Column({ name: 'replacement_asset_id', type: 'uuid', nullable: true })
  replacementAssetId?: string;

  @Column({ name: 'work_order_id', type: 'uuid', nullable: true })
  workOrderId?: string;

  @Column({ name: 'approved_by', type: 'varchar', nullable: true })
  approvedBy?: string;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;
}
