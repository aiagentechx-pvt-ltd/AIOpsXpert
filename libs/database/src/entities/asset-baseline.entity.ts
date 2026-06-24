import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('asset_baselines')
export class AssetBaselineEntity extends BaseTenantEntity {
  @Index()
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'reading_type', type: 'varchar', length: 50 })
  readingType!: string;

  @Column({ type: 'decimal', precision: 10, scale: 4 })
  mean!: number;

  @Column({ name: 'std_dev', type: 'decimal', precision: 10, scale: 4 })
  stdDev!: number;

  @Column({ type: 'decimal', precision: 10, scale: 4 })
  p95!: number;

  @Column({ type: 'decimal', precision: 10, scale: 4 })
  p99!: number;

}
