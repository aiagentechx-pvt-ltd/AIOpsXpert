import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { PmExecutionLog } from '@aiopsxpert/domain';

@Entity({ name: 'pm_execution_log' })
@Index(['tenantId', 'idempotencyKey'], { unique: true })
@Index(['tenantId', 'scheduleId'])
export class PmExecutionLogEntity extends BaseTenantEntity implements Omit<PmExecutionLog, keyof BaseTenantEntity> {
  @Column({ name: 'schedule_id', type: 'uuid' })
  scheduleId!: string;

  @Column({ name: 'work_order_id', type: 'uuid', nullable: true })
  workOrderId?: string;

  @Column({ name: 'execution_date', type: 'timestamp with time zone' })
  executionDate!: Date;

  @Column({ name: 'scheduled_date', type: 'timestamp with time zone' })
  scheduledDate!: Date;

  @Column({ name: 'idempotency_key', type: 'varchar' })
  idempotencyKey!: string;

  @Column({ type: 'varchar' })
  status!: 'generated' | 'skipped' | 'failed';

  @Column({ name: 'skip_reason', type: 'text', nullable: true })
  skipReason?: string;

  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason?: string;

  @Column({ name: 'generated_by', type: 'varchar' })
  generatedBy!: string;

  @Column({ name: 'meter_value_at_execution', type: 'numeric', precision: 12, scale: 2, nullable: true })
  meterValueAtExecution?: number;
}
