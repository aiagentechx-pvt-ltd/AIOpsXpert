import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

@Entity({ name: 'asset_baseline_v2' })
@Index('idx_asset_baseline_v2_lookup', ['tenantId', 'assetId', 'readingType', 'dayType'])
export class AssetBaselineV2Entity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'reading_type', type: 'varchar', length: 64 })
  readingType!: string;

  @Column({ name: 'shift_id', type: 'varchar', length: 64, nullable: true })
  shiftId?: string;

  @Column({ name: 'day_type', type: 'varchar', length: 32 })
  dayType!: string;

  @Column({ name: 'operating_state_id', type: 'uuid', nullable: true })
  operatingStateId?: string;

  @Column({ name: 'ewma_mean', type: 'double precision', default: 0 })
  ewmaMean!: number;

  @Column({ name: 'ewma_variance', type: 'double precision', default: 0 })
  ewmaVariance!: number;

  @Column({ name: 'mad', type: 'double precision', default: 0 })
  mad!: number;

  @Column({ name: 'median', type: 'double precision', default: 0 })
  median!: number;

  @Column({ name: 'p99', type: 'double precision', default: 0 })
  p99!: number;

  @Column({ name: 'p01', type: 'double precision', default: 0 })
  p01!: number;

  // Raw SQL default: written as the number 0.05, the schema drift test reported
  // SET DEFAULT '0.05' against the migration's DEFAULT 0.05.
  @Column({ name: 'decay_factor', type: 'double precision', default: () => '0.05' })
  decayFactor!: number;

  @Column({ name: 'sample_count', type: 'int', default: 0 })
  sampleCount!: number;
}
