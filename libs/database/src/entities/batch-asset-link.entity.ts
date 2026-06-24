import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('batch_asset_links')
export class BatchAssetLinkEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'batch_id', type: 'uuid' })
  batchId!: string;

  @Index()
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @CreateDateColumn({ name: 'linked_at' })
  linkedAt!: Date;

  @Column({ name: 'linked_by' })
  linkedBy!: string;
}
