
import { Repository } from 'typeorm';
import { EvidenceRecord, EvidenceRecordRepository } from '@aiopsxpert/domain';
import { EvidenceRecordEntity } from '../entities/evidence-record.entity';

export class TypeOrmEvidenceRecordRepository implements EvidenceRecordRepository {
  constructor(
    private readonly repo: Repository<EvidenceRecordEntity>,
  ) {}

  private toDomain(e: EvidenceRecordEntity): EvidenceRecord {
    return {
      id: e.id,
      tenantId: e.tenantId,
      instanceId: e.instanceId,
      stageDefinitionId: e.stageDefinitionId,
      blobKey: e.blobKey,
      blobSha256: e.blobSha256,
      mimeType: e.mimeType,
      sizeBytes: e.sizeBytes,
      uploadedBy: e.uploadedBy,
      uploadedAt: e.uploadedAt,
      verifiedAt: e.verifiedAt,
      idempotencyKey: e.idempotencyKey,
    };
  }

  async save(record: EvidenceRecord): Promise<EvidenceRecord> {
    const saved = await this.repo.save({
      id: record.id,
      tenantId: record.tenantId,
      instanceId: record.instanceId,
      stageDefinitionId: record.stageDefinitionId,
      blobKey: record.blobKey,
      blobSha256: record.blobSha256,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      uploadedBy: record.uploadedBy,
      uploadedAt: record.uploadedAt,
      verifiedAt: record.verifiedAt,
      idempotencyKey: record.idempotencyKey,
    });
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<EvidenceRecord | null> {
    const e = await this.repo.findOne({ where: { tenantId, id } });
    return e ? this.toDomain(e) : null;
  }

  async findByInstance(tenantId: string, instanceId: string): Promise<EvidenceRecord[]> {
    const rows = await this.repo.find({ where: { tenantId, instanceId } });
    return rows.map((e) => this.toDomain(e));
  }

  async findByIdempotencyKey(tenantId: string, key: string): Promise<EvidenceRecord | null> {
    const e = await this.repo.findOne({ where: { tenantId, idempotencyKey: key } });
    return e ? this.toDomain(e) : null;
  }

  async markVerified(tenantId: string, id: string, verifiedAt: Date): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update(EvidenceRecordEntity)
      .set({ verifiedAt })
      .where('tenant_id = :tenantId', { tenantId })
      .andWhere('id = :id', { id })
      .execute();
  }
}
