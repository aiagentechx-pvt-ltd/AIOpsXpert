import { Column, Entity } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { ConditionOperator, AlertAction } from '@aiopsxpert/domain';

@Entity('condition_thresholds')
export class ConditionThresholdEntity extends BaseTenantEntity {
  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column({ name: 'reading_type', type: 'varchar' })
  readingType!: string;

  @Column({ name: 'warning_value', type: 'decimal', precision: 14, scale: 4 })
  warningValue!: number;

  @Column({ name: 'critical_value', type: 'decimal', precision: 14, scale: 4 })
  criticalValue!: number;

  @Column({ name: 'operator', type: 'varchar' })
  operator!: ConditionOperator;

  @Column({ name: 'sustained_duration_minutes', type: 'int', default: 0 })
  sustainedDurationMinutes!: number;

  @Column({ name: 'action', type: 'varchar' })
  action!: AlertAction;
}
