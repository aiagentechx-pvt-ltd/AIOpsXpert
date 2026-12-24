import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ProcessWorkflowInstanceEntity } from './process-workflow-instance.entity';

@Entity('evidence_records')
@Unique('evidence_records_tenant_id_idempotency_key_key', ['tenantId', 'idempotencyKey'])
@Index('idx_evr_instance', ['tenantId', 'instanceId'])
@Index('idx_evr_stage', ['tenantId', 'instanceId', 'stageDefinitionId'])
@Index('idx_evr_idem', ['tenantId', 'idempotencyKey'])
export class EvidenceRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'instance_id', type: 'uuid' })
  instanceId!: string;

  @ManyToOne(() => ProcessWorkflowInstanceEntity)
  @JoinColumn({ name: 'instance_id', foreignKeyConstraintName: 'evidence_records_instance_id_fkey' })
  instance?: ProcessWorkflowInstanceEntity;

  @Column({ name: 'stage_definition_id' })
  stageDefinitionId!: string;

  @Column({ name: 'blob_key' })
  blobKey!: string;

  @Column({ name: 'blob_sha256', type: 'char', length: 64 })
  blobSha256!: string;

  @Column({ name: 'mime_type' })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'bigint' })
  sizeBytes!: number;

  @Column({ name: 'uploaded_by' })
  uploadedBy!: string;

  @CreateDateColumn({ name: 'uploaded_at', type: 'timestamptz' })
  uploadedAt!: Date;

  @Column({ name: 'verified_at', nullable: true, type: 'timestamptz' })
  verifiedAt?: Date;

  @Column({ name: 'idempotency_key' })
  idempotencyKey!: string;
}
