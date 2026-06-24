import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Batch, BatchAssetLink, BatchRepository } from '@aiopsxpert/domain';
import { BatchEntity } from '../entities/batch.entity';
import { BatchAssetLinkEntity } from '../entities/batch-asset-link.entity';

@Injectable()
export class TypeOrmBatchRepository implements BatchRepository {
  constructor(
    @InjectRepository(BatchEntity)
    private readonly repo: Repository<BatchEntity>,
    @InjectRepository(BatchAssetLinkEntity)
    private readonly linkRepo: Repository<BatchAssetLinkEntity>,
  ) {}

  private toDomain(e: BatchEntity): Batch {
    return {
      id: e.id,
      tenantId: e.tenantId,
      batchNumber: e.batchNumber,
      productCode: e.productCode,
      productName: e.productName,
      status: e.status,
      targetQuantity: e.targetQuantity,
      actualQuantity: e.actualQuantity,
      unitOfMeasure: e.unitOfMeasure,
      startedAt: e.startedAt,
      completedAt: e.completedAt,
      createdBy: e.createdBy,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  private linkToDomain(e: BatchAssetLinkEntity): BatchAssetLink {
    return {
      id: e.id,
      tenantId: e.tenantId,
      batchId: e.batchId,
      assetId: e.assetId,
      linkedAt: e.linkedAt,
      linkedBy: e.linkedBy,
    };
  }

  async findById(tenantId: string, id: string): Promise<Batch | null> {
    const e = await this.repo.findOne({ where: { tenantId, id } });
    return e ? this.toDomain(e) : null;
  }

  async findByBatchNumber(tenantId: string, batchNumber: string): Promise<Batch | null> {
    const e = await this.repo.findOne({ where: { tenantId, batchNumber } });
    return e ? this.toDomain(e) : null;
  }

  async save(batch: Batch): Promise<Batch> {
    const saved = await this.repo.save({
      id: batch.id,
      tenantId: batch.tenantId,
      batchNumber: batch.batchNumber,
      productCode: batch.productCode,
      productName: batch.productName,
      status: batch.status,
      targetQuantity: batch.targetQuantity,
      actualQuantity: batch.actualQuantity,
      unitOfMeasure: batch.unitOfMeasure,
      startedAt: batch.startedAt,
      completedAt: batch.completedAt,
      createdBy: batch.createdBy,
    });
    return this.toDomain(saved);
  }

  async listByTenant(tenantId: string): Promise<Batch[]> {
    const rows = await this.repo.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
    return rows.map((e) => this.toDomain(e));
  }

  async linkAsset(link: BatchAssetLink): Promise<BatchAssetLink> {
    const saved = await this.linkRepo.save({
      id: link.id,
      tenantId: link.tenantId,
      batchId: link.batchId,
      assetId: link.assetId,
      linkedAt: link.linkedAt,
      linkedBy: link.linkedBy,
    });
    return this.linkToDomain(saved);
  }

  async findAssetLinks(tenantId: string, batchId: string): Promise<BatchAssetLink[]> {
    const rows = await this.linkRepo.find({ where: { tenantId, batchId } });
    return rows.map((e) => this.linkToDomain(e));
  }
}
