import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ProcessWorkflowStatus, StageInstance } from '@aiopsxpert/domain';
import { WorkflowDefinitionVersionEntity } from './workflow-definition-version.entity';

@Entity('process_workflow_instances')
@Index('idx_pwi_tenant', ['tenantId'])
@Index('idx_pwi_status', ['tenantId', 'status'])
@Index('idx_pwi_asset', ['tenantId', 'assetId'])
@Index('idx_pwi_batch', ['tenantId', 'batchId'])
@Index('idx_pwi_topology', ['tenantId', 'topologyNodeId'])
// The migration owns idx_pwi_started on (tenant_id, started_at DESC): @Index cannot express a descending column.
@Index('idx_pwi_started', { synchronize: false })
export class ProcessWorkflowInstanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'definition_version_id', type: 'uuid' })
  definitionVersionId!: string;

  @ManyToOne(() => WorkflowDefinitionVersionEntity)
  @JoinColumn({ name: 'definition_version_id', foreignKeyConstraintName: 'process_workflow_instances_definition_version_id_fkey' })
  definitionVersion?: WorkflowDefinitionVersionEntity;

  @Column({ name: 'topology_node_id', nullable: true, type: 'uuid' })
  topologyNodeId?: string;

  @Column({ name: 'asset_id', nullable: true, type: 'uuid' })
  assetId?: string;

  @Column({ name: 'batch_id', nullable: true, type: 'uuid' })
  batchId?: string;

  @Column({
    type: 'enum',
    enum: ['in_progress', 'completed', 'rejected', 'aborted'],
    default: 'in_progress',
    enumName: 'pw_instance_status_enum',
  })
  status!: ProcessWorkflowStatus;

  @Column({ name: 'started_by' })
  startedBy!: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamptz' })
  completedAt?: Date;

  @Column({ name: 'current_stage_id', nullable: true })
  currentStageId?: string;

  @Column({ type: 'jsonb', default: [] })
  stages!: StageInstance[];

  @Column({ name: 'operator_notes', nullable: true, type: 'text' })
  operatorNotes?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
