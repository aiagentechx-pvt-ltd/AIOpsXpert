import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'audit_log' })
@Index('idx_audit_log_chain_lookup', ['tenantId', 'entityType', 'entityId', 'timestamp'])
export class AuditLogEntity extends BaseTenantEntity {
  @Column({ name: 'entity_type' })
  entityType!: string;

  @Column({ name: 'entity_id' })
  entityId!: string;

  @Column()
  action!: string;

  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ type: 'jsonb', nullable: true })
  changes?: Record<string, unknown>;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress?: string;

  @Column({ name: 'user_agent', nullable: true })
  userAgent?: string;

  @Column({ type: 'timestamptz' })
  timestamp!: Date;

  @Column({ name: 'prev_hash', type: 'varchar', length: 64, nullable: true })
  prevHash?: string | null;

  @Column({ name: 'hash', type: 'varchar', length: 64, default: '' })
  hash!: string;
}

@Entity({ name: 'electronic_signature' })
export class ElectronicSignatureEntity extends BaseTenantEntity {
  @Column({ name: 'entity_type' })
  entityType!: string;

  @Column({ name: 'entity_id' })
  entityId!: string;

  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ type: 'timestamptz', name: 'signed_at' })
  signedAt!: Date;

  @Column()
  reason!: string;

  @Column({ name: 'signature_hash' })
  signatureHash!: string;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress?: string;
}
