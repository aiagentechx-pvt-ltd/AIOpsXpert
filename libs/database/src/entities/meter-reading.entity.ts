import { Entity, Column, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { MeterReading, IntervalType } from '@aiopsxpert/domain';

@Entity('meter_readings')
export class MeterReadingEntity extends BaseTenantEntity implements MeterReading {
  @Column()
  @Index()
  assetId!: string;

  @Column({ type: 'timestamp' })
  @Index()
  readingDate!: Date;

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  value!: number;

  @Column({ type: 'varchar' })
  meterType!: IntervalType;

  @Column()
  recordedBy!: string;

  @Column({ default: 'manual' })
  source!: 'manual' | 'iot' | 'system';

  @Column({ nullable: true })
  @Index({ unique: true })
  idempotencyKey?: string;
}
