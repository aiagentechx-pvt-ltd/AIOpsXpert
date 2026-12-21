import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';
import { BatchStatus } from '@aiopsxpert/domain';

@Entity('batches')
@Index('idx_batch_product', ['tenantId', 'productCode'])
@Index('idx_batch_status', ['tenantId', 'status'])
@Unique('batches_tenant_id_batch_number_key', ['tenantId', 'batchNumber'])
export class BatchEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('idx_batch_tenant')
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Index()
  @Column({ name: 'batch_number' })
  batchNumber!: string;

  @Column({ name: 'product_code' })
  productCode!: string;

  @Column({ name: 'product_name', nullable: true })
  productName?: string;

  @Column({
    type: 'enum',
    enum: ['planned', 'in_clearance', 'cleared', 'in_production', 'completed', 'rejected'],
    default: 'planned',
    enumName: 'batch_status_enum',
  })
  status!: BatchStatus;

  @Column({ name: 'target_quantity', nullable: true, type: 'numeric' })
  targetQuantity?: number;

  @Column({ name: 'actual_quantity', nullable: true, type: 'numeric' })
  actualQuantity?: number;

  @Column({ name: 'unit_of_measure', nullable: true })
  unitOfMeasure?: string;

  // ── ADR-0038 GxP extension (additive, all-nullable — Sprint 7 LC pilot unaffected) ──
  @Column({
    name: 'batch_kind',
    type: 'enum',
    enum: ['api', 'drug_product'],
    enumName: 'batch_kind_enum',
    nullable: true,
  })
  batchKind?: 'api' | 'drug_product';

  @Column({
    name: 'dosage_form',
    type: 'enum',
    enum: ['tablet', 'capsule', 'injection', 'syrup', 'cream', 'powder_for_reconstitution', 'ointment', 'other'],
    enumName: 'dosage_form_enum',
    nullable: true,
  })
  dosageForm?: 'tablet' | 'capsule' | 'injection' | 'syrup' | 'cream' | 'powder_for_reconstitution' | 'ointment' | 'other';

  @Column({ nullable: true })
  strength?: string;

  @Column({ name: 'potency_percent', type: 'numeric', precision: 5, scale: 2, nullable: true })
  potencyPercent?: number;

  @Column({ name: 'assay_percent', type: 'numeric', precision: 5, scale: 2, nullable: true })
  assayPercent?: number;

  @Column({ name: 'manufacturing_date', type: 'date', nullable: true })
  manufacturingDate?: Date;

  @Index('idx_batch_expiry')
  @Column({ name: 'expiry_date', type: 'date', nullable: true })
  expiryDate?: Date;

  @Column({ name: 'retest_date', type: 'date', nullable: true })
  retestDate?: Date;

  @Column({ name: 'coa_document_url', nullable: true })
  coaDocumentUrl?: string;

  @Column({ name: 'started_at', nullable: true, type: 'timestamptz' })
  startedAt?: Date;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamptz' })
  completedAt?: Date;

  @Column({ name: 'created_by' })
  createdBy!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
