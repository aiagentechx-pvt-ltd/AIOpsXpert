import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ProcessWorkflowStatus, StageInstance } from '@aiopsxpert/domain';

@Entity('process_workflow_instances')
export class ProcessWorkflowInstanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'definition_version_id', type: 'uuid' })
  definitionVersionId!: string;

  @Column({ name: 'topology_node_id', nullable: true, type: 'uuid' })
  topologyNodeId?: string;

  @Index()
  @Column({ name: 'asset_id', nullable: true, type: 'uuid' })
  assetId?: string;

  @Index()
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

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
