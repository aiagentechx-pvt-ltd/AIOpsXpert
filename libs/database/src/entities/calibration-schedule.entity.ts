import { Entity, Column, Index, Unique } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { CalibrationIntervalType } from '@aiopsxpert/domain';

@Entity({ name: 'calibration_schedule' })
@Unique('UQ_calibration_schedule_tenant_asset_standard', ['tenantId', 'assetId', 'standardReference'])
export class CalibrationScheduleEntity extends BaseTenantEntity {
  @Index()
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'component_id', type: 'uuid', nullable: true })
  componentId?: string;

  @Column({
    name: 'interval_type',
    type: 'enum',
    enum: CalibrationIntervalType,
    default: CalibrationIntervalType.Days,
  })
  intervalType!: CalibrationIntervalType;

  @Column({ name: 'interval_value' })
  intervalValue!: number;

  @Column({ name: 'last_calibration_date', type: 'timestamp', nullable: true })
  lastCalibrationDate?: Date;

  @Column({ name: 'next_due_date', type: 'timestamp' })
  nextDueDate!: Date;

  @Column({ name: 'last_work_order_due_date', type: 'timestamp', nullable: true })
  lastWorkOrderDueDate?: Date;

  @Column({ name: 'standard_reference' })
  standardReference!: string;

  @Column({ name: 'auto_create_work_order', default: true })
  autoCreateWorkOrder!: boolean;

  @Column({ name: 'responsible_role' })
  responsibleRole!: string;

  @Column({ name: 'tolerance', nullable: true })
  tolerance?: string;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;
}
