import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { AlertSeverity } from '@aiopsxpert/domain';

@Entity('sensor_alerts')
export class SensorAlertEntity extends BaseTenantEntity {
  @Column({ name: 'device_id', type: 'uuid' })
  deviceId!: string;

  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'alert_type', type: 'varchar' })
  alertType!: string;

  @Column({ name: 'severity', type: 'varchar' })
  severity!: AlertSeverity;

  @Column({ name: 'reading_value', type: 'decimal', precision: 14, scale: 4 })
  reading!: number;

  @Column({ name: 'threshold_value', type: 'decimal', precision: 14, scale: 4 })
  threshold!: number;

  @Column({ name: 'acknowledged_at', type: 'timestamp', nullable: true })
  acknowledgedAt?: Date;

  @Column({ name: 'resolved_at', type: 'timestamp', nullable: true })
  resolvedAt?: Date;
}
