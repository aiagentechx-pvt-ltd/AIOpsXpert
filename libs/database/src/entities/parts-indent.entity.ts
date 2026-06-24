import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity('parts_indents')
export class PartsIndentEntity extends BaseTenantEntity {
  @Column({ name: 'work_order_id', type: 'uuid' })
  @Index()
  workOrderId!: string;

  @Column({ name: 'task_id', type: 'uuid', nullable: true })
  taskId?: string;

  @Column({ name: 'requested_by', type: 'varchar' })
  requestedBy!: string;

  @Column({ name: 'requested_at', type: 'timestamptz' })
  requestedAt!: Date;

  @Column({ name: 'items', type: 'jsonb', default: '[]' })
  items!: any[];

  @Column({ name: 'status', type: 'varchar', default: 'pending' })
  @Index()
  status!: string;

  @Column({ name: 'approved_by', type: 'varchar', nullable: true })
  approvedBy?: string;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'issued_by', type: 'varchar', nullable: true })
  issuedBy?: string;

  @Column({ name: 'issued_at', type: 'timestamptz', nullable: true })
  issuedAt?: Date;

  @Column({ name: 'rejected_reason', type: 'text', nullable: true })
  rejectedReason?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;
}
