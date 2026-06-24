import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { SensorDeviceStatus } from '@aiopsxpert/domain';

@Entity('sensor_devices')
export class SensorDeviceEntity extends BaseTenantEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'site_id', type: 'uuid' })
  siteId!: string;

  @Column({ name: 'device_type', type: 'varchar' })
  deviceType!: string;

  @Column({ name: 'protocol', type: 'varchar' })
  protocol!: string;

  @Column({ name: 'status', type: 'varchar', default: SensorDeviceStatus.Active })
  status!: SensorDeviceStatus;

  @Column({ name: 'credentials', type: 'varchar', nullable: true })
  credentials?: string;

  @Column({ name: 'last_heartbeat', type: 'timestamp', nullable: true })
  lastHeartbeat?: Date;
}
