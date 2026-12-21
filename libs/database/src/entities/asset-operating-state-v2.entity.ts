import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';

@Entity({ name: 'asset_operating_state_v2' })
@Index('idx_asset_op_state_v2_asset', ['tenantId', 'assetId'])
export class AssetOperatingStateV2Entity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'state_label', type: 'varchar', length: 32 })
  stateLabel!: string;

  /** Cluster centroid serialised as JSON number array. */
  @Column({ name: 'centroid_vector', type: 'text' })
  centroidVector!: string;

  @Column({ name: 'sample_count', type: 'int', default: 0 })
  sampleCount!: number;

  @Column({ name: 'first_seen_at', type: 'timestamptz' })
  firstSeenAt!: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz' })
  lastSeenAt!: Date;
}
