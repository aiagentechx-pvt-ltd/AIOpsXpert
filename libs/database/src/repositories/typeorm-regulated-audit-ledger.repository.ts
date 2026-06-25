
import { Repository } from 'typeorm';
import {
  RegulatedAuditLedgerRepository,
  RegulatedAuditLedgerRow,
} from '@aiopsxpert/domain';
import { computeRegulatedRowHash } from '../utils/regulated-hash';
import { RegulatedAuditLedgerEntity } from '../entities/regulated-audit-ledger.entity';

export class TypeOrmRegulatedAuditLedgerRepository implements RegulatedAuditLedgerRepository {
  constructor(
    private readonly repo: Repository<RegulatedAuditLedgerEntity>,
  ) {}

  private toDomain(e: RegulatedAuditLedgerEntity): RegulatedAuditLedgerRow {
    return {
      id: e.id,
      tenantId: e.tenantId,
      aggregateType: e.aggregateType,
      aggregateId: e.aggregateId,
      sequence: e.sequence,
      eventType: e.eventType,
      eventId: e.eventId,
      actorId: e.actorId,
      actionDetail: e.actionDetail,
      prevHash: e.prevHash ?? null,
      rowHash: e.rowHash,
      requestId: e.requestId,
      correlationId: e.correlationId,
      traceId: e.traceId,
      trustedOccurredAt: e.trustedOccurredAt,
      deviceOccurredAt: e.deviceOccurredAt,
    };
  }

  async append(row: Omit<RegulatedAuditLedgerRow, 'id' | 'rowHash'>): Promise<RegulatedAuditLedgerRow> {
    const rowHash = computeRegulatedRowHash(row.prevHash, row);
    const saved = await this.repo.save({
      tenantId: row.tenantId,
      aggregateType: row.aggregateType,
      aggregateId: row.aggregateId,
      sequence: row.sequence,
      eventType: row.eventType,
      eventId: row.eventId,
      actorId: row.actorId,
      actionDetail: row.actionDetail,
      prevHash: row.prevHash ?? undefined,
      rowHash,
      requestId: row.requestId,
      correlationId: row.correlationId,
      traceId: row.traceId,
      trustedOccurredAt: row.trustedOccurredAt,
      deviceOccurredAt: row.deviceOccurredAt,
    });
    return this.toDomain(saved);
  }

  async listByAggregate(
    tenantId: string,
    aggregateType: string,
    aggregateId: string,
  ): Promise<RegulatedAuditLedgerRow[]> {
    const rows = await this.repo
      .createQueryBuilder('r')
      .where('r.tenant_id = :tenantId', { tenantId })
      .andWhere('r.aggregate_type = :aggregateType', { aggregateType })
      .andWhere('r.aggregate_id = :aggregateId', { aggregateId })
      .orderBy('r.sequence', 'ASC')
      .getMany();
    return rows.map((e) => this.toDomain(e));
  }

  async getLastRow(
    tenantId: string,
    aggregateType: string,
    aggregateId: string,
  ): Promise<RegulatedAuditLedgerRow | null> {
    const e = await this.repo
      .createQueryBuilder('r')
      .where('r.tenant_id = :tenantId', { tenantId })
      .andWhere('r.aggregate_type = :aggregateType', { aggregateType })
      .andWhere('r.aggregate_id = :aggregateId', { aggregateId })
      .orderBy('r.sequence', 'DESC')
      .limit(1)
      .getOne();
    return e ? this.toDomain(e) : null;
  }
}
