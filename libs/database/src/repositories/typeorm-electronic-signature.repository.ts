import { Repository } from 'typeorm';
import { ElectronicSignature, ElectronicSignatureRepository } from '@aiopsxpert/domain';
import { ElectronicSignatureEntity } from '../entities/compliance.entity';

export class TypeOrmElectronicSignatureRepository implements ElectronicSignatureRepository {
  constructor(private readonly repository: Repository<ElectronicSignatureEntity>) {}

  private mapToDomain(entity: ElectronicSignatureEntity): ElectronicSignature {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      userId: entity.userId,
      entityType: entity.entityType,
      entityId: entity.entityId,
      reason: entity.reason,
      signatureHash: entity.signatureHash,
      signedAt: entity.signedAt,
      ipAddress: entity.ipAddress,
      version: entity.version,
    };
  }

  private mapToEntity(domain: ElectronicSignature): ElectronicSignatureEntity {
    const entity = new ElectronicSignatureEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.userId = domain.userId;
    entity.entityType = domain.entityType;
    entity.entityId = domain.entityId;
    entity.reason = domain.reason;
    entity.signatureHash = domain.signatureHash;
    entity.signedAt = domain.signedAt;
    entity.ipAddress = domain.ipAddress;
    if (domain.version !== undefined) {
      entity.version = domain.version;
    }
    return entity;
  }

  async save(signature: ElectronicSignature): Promise<ElectronicSignature> {
    const entity = this.mapToEntity(signature);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByEntity(tenantId: string, entityType: string, entityId: string): Promise<ElectronicSignature[]> {
    const entities = await this.repository.find({
      where: { tenantId, entityType, entityId },
      order: { signedAt: 'DESC' },
    });
    return entities.map(this.mapToDomain);
  }
}
