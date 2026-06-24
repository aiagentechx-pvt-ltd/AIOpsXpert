import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('sensor_readings')
@Index(['tenantId', 'assetId', 'readingType', 'timestamp'])
export class SensorReadingEntity extends BaseTenantEntity {
  @Column({ name: 'device_id', type: 'uuid' })
  deviceId!: string;

  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'reading_type', type: 'varchar' })
  readingType!: string;

  @Column({ name: 'value', type: 'decimal', precision: 14, scale: 4 })
  value!: number;

  @Column({ name: 'unit', type: 'varchar' })
  unit!: string;

  @Column({ name: 'timestamp', type: 'timestamp' })
  timestamp!: Date;

  @Column({ name: 'quality', type: 'varchar', default: 'good' })
  quality!: string;

  @Column({ name: 'idempotency_key', type: 'varchar', nullable: true })
  idempotencyKey?: string;

  @Column({ name: 'event_version', type: 'varchar', nullable: true })
  eventVersion?: string;
}
