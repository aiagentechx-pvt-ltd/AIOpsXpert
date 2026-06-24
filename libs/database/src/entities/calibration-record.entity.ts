import { Entity, Column, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { CalibrationResult } from '@aiopsxpert/domain';

@Entity({ name: 'calibration_record' })
export class CalibrationRecordEntity extends BaseTenantEntity {
  @Index()
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Index()
  @Column({ name: 'schedule_id', type: 'uuid', nullable: true })
  scheduleId?: string;

  @Index()
  @Column({ name: 'work_order_id', type: 'uuid', nullable: true })
  workOrderId?: string;

  @Column({ name: 'calibrated_by' })
  calibratedBy!: string;

  @Column({ name: 'calibrated_at', type: 'timestamp' })
  calibratedAt!: Date;

  @Column({
    name: 'result',
    type: 'enum',
    enum: CalibrationResult
  })
  result!: CalibrationResult;

  @Column({ name: 'reference_standard' })
  referenceStandard!: string;

  @Column({ name: 'measured_value', type: 'numeric', precision: 10, scale: 4, nullable: true })
  measuredValue?: number;

  @Column({ name: 'expected_value', type: 'numeric', precision: 10, scale: 4, nullable: true })
  expectedValue?: number;

  @Column({ name: 'tolerance', type: 'numeric', precision: 10, scale: 4, nullable: true })
  tolerance?: number;

  @Column({ name: 'uncertainty', type: 'numeric', precision: 10, scale: 4, nullable: true })
  uncertainty?: number;

  @Column({ name: 'environmental_conditions', type: 'jsonb', nullable: true })
  environmentalConditions?: {
    temperature?: number;
    humidity?: number;
    pressure?: number;
  };

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes?: string;

  @Index()
  @Column({ name: 'certificate_id', type: 'uuid', nullable: true })
  certificateId?: string;
}
