import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('evidence_records')
export class EvidenceRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'instance_id', type: 'uuid' })
  instanceId!: string;

  @Column({ name: 'stage_definition_id' })
  stageDefinitionId!: string;

  @Column({ name: 'blob_key' })
  blobKey!: string;

  @Column({ name: 'blob_sha256', type: 'varchar', length: 64 })
  blobSha256!: string;

  @Column({ name: 'mime_type' })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'bigint' })
  sizeBytes!: number;

  @Column({ name: 'uploaded_by' })
  uploadedBy!: string;

  @CreateDateColumn({ name: 'uploaded_at' })
  uploadedAt!: Date;

  @Column({ name: 'verified_at', nullable: true, type: 'timestamptz' })
  verifiedAt?: Date;

  @Index()
  @Column({ name: 'idempotency_key' })
  idempotencyKey!: string;
}
