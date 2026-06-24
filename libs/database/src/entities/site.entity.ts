import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { SiteType } from '@aiopsxpert/domain';

@Entity({ name: 'site' })
@Index(['tenantId', 'siteType'])
export class SiteEntity extends BaseTenantEntity {

  @Column()
  name!: string;

  @Column({ type: 'text' })
  address!: string;

  @Column({ type: 'numeric', precision: 10, scale: 7 })
  latitude!: number;

  @Column({ type: 'numeric', precision: 10, scale: 7 })
  longitude!: number;

  @Column({ type: 'enum', enum: SiteType })
  siteType!: SiteType;

  @Column({ name: 'geofence_radius_meters', type: 'int', default: 100 })
  geofenceRadiusMeters!: number;

  @Column({ name: 'access_instructions', type: 'text', nullable: true })
  accessInstructions?: string;

  @Column({ name: 'operating_hours', type: 'jsonb', nullable: true })
  operatingHours?: any;

  @Column({ name: 'contact_name', nullable: true })
  contactName?: string;

  @Column({ name: 'contact_phone', nullable: true })
  contactPhone?: string;

}
