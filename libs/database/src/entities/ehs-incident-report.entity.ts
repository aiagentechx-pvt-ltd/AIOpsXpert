import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { EhsIncidentSeverity, EhsIncidentStatus } from '@aiopsxpert/domain';

@Entity('ehs_incident_reports')
// The migration owns idx_ehs_incident_at on (incident_at DESC): @Index cannot express a descending column.
@Index('idx_ehs_incident_at', { synchronize: false })
export class EhsIncidentReportEntity extends BaseTenantTimestamptzEntity {
  @Column()
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'enum', enum: EhsIncidentSeverity, enumName: 'ehs_incident_severity_enum' })
  severity!: EhsIncidentSeverity;

  @Column({
    type: 'enum',
    enum: EhsIncidentStatus,
    enumName: 'ehs_incident_status_enum',
    default: EhsIncidentStatus.Reported,
  })
  status!: EhsIncidentStatus;

  @Column({ name: 'incident_at', type: 'timestamptz' })
  incidentAt!: Date;

  @Column({ name: 'location_site_id', nullable: true, type: 'uuid' })
  @Index('idx_ehs_incident_site')
  locationSiteId?: string;

  @Column({ name: 'location_description', nullable: true, type: 'text' })
  locationDescription?: string;

  @Column({ nullable: true, type: 'float' })
  latitude?: number;

  @Column({ nullable: true, type: 'float' })
  longitude?: number;

  @Column({ name: 'involved_person_ids', type: 'jsonb', default: [] })
  involvedPersonIds!: string[];

  @Column({ name: 'affected_asset_ids', type: 'jsonb', default: [] })
  affectedAssetIds!: string[];

  @Column({ name: 'linked_work_order_id', nullable: true, type: 'uuid' })
  @Index('idx_ehs_incident_wo')
  linkedWorkOrderId?: string;

  @Column({ name: 'photo_urls', type: 'jsonb', default: [] })
  photoUrls!: string[];

  @Column({ name: 'root_cause', nullable: true, type: 'text' })
  rootCause?: string;

  @Column({ name: 'corrective_actions', nullable: true, type: 'text' })
  correctiveActions?: string;

  @Column({ name: 'reported_by_id', type: 'varchar' })
  reportedById!: string;

  @Column({ name: 'investigated_by_id', nullable: true, type: 'varchar' })
  investigatedById?: string;

  @Column({ name: 'closed_by_id', nullable: true, type: 'varchar' })
  closedById?: string;

  @Column({ name: 'closed_at', nullable: true, type: 'timestamptz' })
  closedAt?: Date;

  @Column({ name: 'factory_act_section', nullable: true, type: 'varchar' })
  factoryActSection?: string;
}
