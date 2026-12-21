import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

@Entity({ name: 'drift_event' })
@Index('idx_drift_event_asset_time', ['tenantId', 'assetId', 'detectedAt'])
export class DriftEventEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'reading_type', type: 'varchar', length: 64 })
  readingType!: string;

  @Column({ name: 'baseline_id', type: 'uuid' })
  baselineId!: string;

  @Column({ name: 'ks_statistic', type: 'double precision' })
  ksStatistic!: number;

  @Column({ name: 'p_value', type: 'double precision' })
  pValue!: number;

  @Column({ name: 'detected_at', type: 'timestamptz' })
  detectedAt!: Date;

  @Column({ name: 'retrain_queued', type: 'boolean', default: false })
  retrainQueued!: boolean;
}
