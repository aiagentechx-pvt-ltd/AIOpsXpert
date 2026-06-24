import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'detector_config_v2' })
@Index('idx_detector_config_v2_key', ['tenantId', 'assetId', 'readingType'])
export class DetectorConfigV2Entity extends BaseTenantEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'reading_type', type: 'varchar', length: 64 })
  readingType!: string;

  @Column({ name: 'detector_kind', type: 'varchar', length: 32 })
  detectorKind!: string;

  @Column({ name: 'threshold_value', type: 'double precision', default: 3.5 })
  thresholdValue!: number;

  @Column({ name: 'evaluated_at', type: 'timestamptz' })
  evaluatedAt!: Date;
}
