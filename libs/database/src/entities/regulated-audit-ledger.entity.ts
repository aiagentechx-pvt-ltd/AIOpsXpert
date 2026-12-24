import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { JsonObject } from '@aiopsxpert/domain';

/**
 * Append-only. Never UPDATE or DELETE.
 * DB-level rules enforce immutability (see migration 1781000020000).
 */
@Entity('regulated_audit_ledger')
@Unique('regulated_audit_ledger_tenant_id_aggregate_type_aggregate_i_key', ['tenantId', 'aggregateType', 'aggregateId', 'sequence'])
@Index('idx_ral_aggregate', ['tenantId', 'aggregateType', 'aggregateId', 'sequence'])
// The migration owns idx_ral_tenant_time on (tenant_id, trusted_occurred_at DESC): @Index cannot express a descending column.
@Index('idx_ral_tenant_time', { synchronize: false })
@Index('idx_ral_event', ['eventId'])
export class RegulatedAuditLedgerEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'aggregate_type' })
  aggregateType!: string;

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

  @Column({ name: 'prev_hash', nullable: true, type: 'char', length: 64 })
  prevHash?: string;

  @Column({ name: 'row_hash', type: 'char', length: 64 })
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
