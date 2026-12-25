import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { LineClearanceStatus } from '@aiopsxpert/domain';
import { BatchEntity } from './batch.entity';
import { ProcessWorkflowInstanceEntity } from './process-workflow-instance.entity';

@Entity('line_clearance_records')
@Index('idx_lc_tenant', ['tenantId'])
@Index('idx_lc_instance', ['tenantId', 'processWorkflowInstanceId'])
@Index('idx_lc_batch', ['tenantId', 'batchId'])
@Index('idx_lc_asset', ['tenantId', 'assetId'])
@Index('idx_lc_topology', ['tenantId', 'topologyNodeId'])
@Index('idx_lc_status', ['tenantId', 'status'])
export class LineClearanceRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'process_workflow_instance_id', type: 'uuid' })
  processWorkflowInstanceId!: string;

  @ManyToOne(() => ProcessWorkflowInstanceEntity)
  @JoinColumn({ name: 'process_workflow_instance_id', foreignKeyConstraintName: 'line_clearance_records_process_workflow_instance_id_fkey' })
  processWorkflowInstance?: ProcessWorkflowInstanceEntity;

  @Column({ name: 'batch_id', nullable: true, type: 'uuid' })
  batchId?: string;

  @ManyToOne(() => BatchEntity)
  @JoinColumn({ name: 'batch_id', foreignKeyConstraintName: 'line_clearance_records_batch_id_fkey' })
  batch?: BatchEntity;

  @Column({ name: 'topology_node_id', nullable: true, type: 'uuid' })
  topologyNodeId?: string;

  @Column({ name: 'asset_id', nullable: true, type: 'uuid' })
  assetId?: string;

  @Column({
    type: 'enum',
    enum: ['in_progress', 'completed', 'rejected'],
    default: 'in_progress',
    enumName: 'lc_status_enum',
  })
  status!: LineClearanceStatus;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamptz' })
  completedAt?: Date;

  @Column({ name: 'operator_user_id' })
  operatorUserId!: string;

  @Column({ name: 'operator_notes', nullable: true, type: 'text' })
  operatorNotes?: string;

  @Column({ name: 'qa_remarks', nullable: true, type: 'text' })
  qaRemarks?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
