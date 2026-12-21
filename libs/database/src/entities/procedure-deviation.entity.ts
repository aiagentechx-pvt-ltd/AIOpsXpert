import { Column, Entity, Index } from 'typeorm';
import { BaseTenantTimestamptzEntity } from './base.entity';
import { ProcedureDeviationReason } from '@aiopsxpert/domain';

@Entity({ name: 'procedure_deviations' })
// The migration owns IDX_procedure_deviations_procedure_occurred on (tenant_id, procedure_id, occurred_at DESC): @Index cannot express a descending column.
@Index('IDX_procedure_deviations_procedure_occurred', { synchronize: false })
export class ProcedureDeviationEntity extends BaseTenantTimestamptzEntity {
  @Column({ name: 'procedure_id' })
  procedureId!: string;

  @Column({ name: 'procedure_step_id', nullable: true })
  procedureStepId?: string;

  @Column({ name: 'work_order_id', nullable: true })
  workOrderId?: string;

  @Column({ name: 'reported_by' })
  reportedBy!: string;

  @Column({ name: 'reason', type: 'varchar', length: 30 })
  reason!: ProcedureDeviationReason;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'correction_taken', type: 'text', nullable: true })
  correctionTaken?: string;

  @Column({ name: 'capa_id', nullable: true })
  capaId?: string;

  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt!: Date;
}
