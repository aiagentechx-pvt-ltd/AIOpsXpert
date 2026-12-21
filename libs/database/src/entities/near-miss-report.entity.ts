import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { NearMissCategory } from '@aiopsxpert/domain';

@Entity('near_miss_reports')
// The migration owns idx_near_miss_at on (incident_at DESC): @Index cannot express a descending column.
@Index('idx_near_miss_at', { synchronize: false })
export class NearMissReportEntity extends BaseTenantTimestamptzEntity {
  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'enum', enum: NearMissCategory, enumName: 'near_miss_category_enum' })
  category!: NearMissCategory;

  @Column({ name: 'incident_at', type: 'timestamptz' })
  incidentAt!: Date;

  @Column({ name: 'location_site_id', nullable: true, type: 'uuid' })
  @Index('idx_near_miss_site')
  locationSiteId?: string;

  @Column({ name: 'location_description', nullable: true, type: 'text' })
  locationDescription?: string;

  @Column({ nullable: true, type: 'float' })
  latitude?: number;

  @Column({ nullable: true, type: 'float' })
  longitude?: number;

  @Column({ name: 'affected_asset_ids', type: 'jsonb', default: [] })
  affectedAssetIds!: string[];

  @Column({ name: 'photo_urls', type: 'jsonb', default: [] })
  photoUrls!: string[];

  @Column({ name: 'immediate_action', type: 'text' })
  immediateAction!: string;

  @Column({ name: 'reported_by_id', type: 'varchar' })
  reportedById!: string;
}
