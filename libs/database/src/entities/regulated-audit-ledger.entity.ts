import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { JsonObject } from '@aiopsxpert/domain';

/**
 * Append-only. Never UPDATE or DELETE.
 * DB-level rules enforce immutability (see migration 1781000020000).
 */
@Entity('regulated_audit_ledger')
export class RegulatedAuditLedgerEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'aggregate_type' })
  aggregateType!: string;

  @Index()
  @Column({ name: 'aggregate_id', type: 'uuid' })
  aggregateId!: string;

  @Column({ type: 'int' })
  sequence!: number;

  @Column({ name: 'event_type' })
  eventType!: string;

  @Column({ name: 'event_id' })
  eventId!: string;

  @Column({ name: 'actor_id' })
  actorId!: string;

  @Column({ name: 'action_detail', type: 'jsonb', default: {} })
  actionDetail!: JsonObject;

  @Column({ name: 'prev_hash', nullable: true, type: 'varchar', length: 64 })
  prevHash?: string;

  @Column({ name: 'row_hash', type: 'varchar', length: 64 })
  rowHash!: string;

  @Column({ name: 'request_id', nullable: true })
  requestId?: string;

  @Column({ name: 'correlation_id', nullable: true })
  correlationId?: string;

  @Column({ name: 'trace_id', nullable: true })
  traceId?: string;

  @Column({ name: 'trusted_occurred_at', type: 'timestamptz' })
  trustedOccurredAt!: Date;

  @Column({ name: 'device_occurred_at', nullable: true, type: 'timestamptz' })
  deviceOccurredAt?: Date;
}
