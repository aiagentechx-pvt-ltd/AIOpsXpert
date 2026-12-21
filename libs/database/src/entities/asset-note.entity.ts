import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { AssetNoteType, AssetNoteVisibility } from '@aiopsxpert/domain';

@Entity({ name: 'asset_notes' })
// The migration owns IDX_asset_notes_tenant_asset_created on (tenant_id, asset_id, created_at DESC): @Index cannot express a descending column.
@Index('IDX_asset_notes_tenant_asset_created', { synchronize: false })
@Index('IDX_asset_notes_tenant_pinned', ['tenantId', 'isPinned'])
export class AssetNoteEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column({ name: 'author_id' })
  authorId!: string;

  @Column({ name: 'author_designation', nullable: true })
  authorDesignation?: string;

  @Column({ name: 'note_type', type: 'varchar', length: 30 })
  noteType!: AssetNoteType;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'jsonb', default: '[]' })
  attachments!: string[];

  @Column({ name: 'linked_work_order_id', nullable: true })
  linkedWorkOrderId?: string;

  @Column({ name: 'linked_spare_part_ids', type: 'jsonb', default: '[]' })
  linkedSparePartIds!: string[];

  @Index('IDX_asset_notes_tags_gin')
  @Column({ type: 'jsonb', default: '[]' })
  tags!: string[];

  @Column({ type: 'varchar', length: 10, default: 'org' })
  visibility!: AssetNoteVisibility;

  @Column({ name: 'is_pinned', default: false })
  isPinned!: boolean;
}
