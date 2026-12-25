import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BatchEntity } from './batch.entity';

@Entity('batch_asset_links')
@Unique('batch_asset_links_tenant_id_batch_id_asset_id_key', ['tenantId', 'batchId', 'assetId'])
@Index('idx_bal_batch', ['tenantId', 'batchId'])
@Index('idx_bal_asset', ['tenantId', 'assetId'])
export class BatchAssetLinkEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'batch_id', type: 'uuid' })
  batchId!: string;

  @ManyToOne(() => BatchEntity)
  @JoinColumn({ name: 'batch_id', foreignKeyConstraintName: 'batch_asset_links_batch_id_fkey' })
  batch?: BatchEntity;

  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @CreateDateColumn({ name: 'linked_at', type: 'timestamptz' })
  linkedAt!: Date;

  @Column({ name: 'linked_by' })
  linkedBy!: string;
}
