import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { LineClearanceStatus } from '@aiopsxpert/domain';

@Entity('line_clearance_records')
export class LineClearanceRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'process_workflow_instance_id', type: 'uuid' })
  processWorkflowInstanceId!: string;

  @Column({ name: 'batch_id', nullable: true, type: 'uuid' })
  batchId?: string;

  @Column({ name: 'topology_node_id', nullable: true, type: 'uuid' })
  topologyNodeId?: string;

  @Index()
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

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
