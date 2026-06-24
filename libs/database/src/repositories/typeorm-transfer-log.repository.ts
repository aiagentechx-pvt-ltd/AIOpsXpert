import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, In } from 'typeorm';
import { AssetTransferLog, AssetTransferLogRepository, AssetTransferStatus } from '@aiopsxpert/domain';
import { AssetTransferLogEntity } from '../entities/asset.entity';

@Injectable()
export class TypeOrmTransferLogRepository implements AssetTransferLogRepository {
  constructor(
    @InjectRepository(AssetTransferLogEntity)
    private readonly repository: Repository<AssetTransferLogEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<AssetTransferLog | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByAssetId(tenantId: string, assetId: string): Promise<AssetTransferLog[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isDeleted: false },
      order: { transferredAt: 'DESC' }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findActiveTransfer(tenantId: string, assetId: string): Promise<AssetTransferLog | null> {
    const entity = await this.repository.findOne({
      where: { 
        tenantId, 
        assetId, 
        status: Not(AssetTransferStatus.Received),
        isDeleted: false 
      },
      order: { transferredAt: 'DESC' }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findPendingByTenant(tenantId: string): Promise<AssetTransferLog[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        status: In([AssetTransferStatus.Initiated, AssetTransferStatus.InTransit]),
        isDeleted: false,
      },
      order: { transferredAt: 'DESC' },
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async save(log: AssetTransferLog): Promise<AssetTransferLog> {
    const entity = this.mapToEntity(log);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  private mapToDomain(entity: AssetTransferLogEntity): AssetTransferLog {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      fromSiteId: entity.fromSiteId,
      toSiteId: entity.toSiteId,
      transferredBy: entity.transferredBy,
      transferredAt: entity.transferredAt,
      reason: entity.reason,
      status: entity.status,
      receivedBy: entity.receivedBy,
      receivedAt: entity.receivedAt,
      notes: entity.notes
    };
  }

  private mapToEntity(domain: AssetTransferLog): AssetTransferLogEntity {
    const entity = new AssetTransferLogEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.fromSiteId = domain.fromSiteId;
    entity.toSiteId = domain.toSiteId;
    entity.transferredBy = domain.transferredBy;
    entity.transferredAt = domain.transferredAt;
    entity.reason = domain.reason;
    entity.status = domain.status;
    entity.receivedBy = domain.receivedBy;
    entity.receivedAt = domain.receivedAt;
    entity.notes = domain.notes;
    return entity;
  }
}
