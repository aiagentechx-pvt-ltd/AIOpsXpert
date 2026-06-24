import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssetDecision, AssetDecisionRepository } from '@aiopsxpert/domain';
import { AssetDecisionEntity } from '../entities/asset-decision.entity';

@Injectable()
export class TypeOrmAssetDecisionRepository implements AssetDecisionRepository {
  constructor(
    @InjectRepository(AssetDecisionEntity)
    private readonly repository: Repository<AssetDecisionEntity>,
  ) {}

  async findByAssetId(tenantId: string, assetId: string): Promise<AssetDecision[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isDeleted: false },
      order: { createdAt: 'DESC' },
    });
    return entities.map(e => this.mapToDomain(e));
  }

  async findLatestByAssetId(tenantId: string, assetId: string): Promise<AssetDecision | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, assetId, isDeleted: false },
      order: { createdAt: 'DESC' },
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async save(decision: AssetDecision): Promise<AssetDecision> {
    const entity = this.mapToEntity(decision);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  private mapToDomain(e: AssetDecisionEntity): AssetDecision {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      decisionType: e.decisionType,
      rootCauseAnalysis: e.rootCauseAnalysis,
      failureMode: e.failureMode,
      recommendations: e.recommendations,
      salvageValue: e.salvageValue ? Number(e.salvageValue) : undefined,
      disposalCost: e.disposalCost ? Number(e.disposalCost) : undefined,
      replacementAssetId: e.replacementAssetId,
      workOrderId: e.workOrderId,
      approvedBy: e.approvedBy,
      approvedAt: e.approvedAt,
      createdBy: e.createdBy ?? '',
      createdAt: e.createdAt,
    };
  }

  private mapToEntity(d: AssetDecision): AssetDecisionEntity {
    const entity = new AssetDecisionEntity();
    entity.id = d.id;
    entity.tenantId = d.tenantId;
    entity.assetId = d.assetId;
    entity.decisionType = d.decisionType;
    entity.rootCauseAnalysis = d.rootCauseAnalysis;
    entity.failureMode = d.failureMode;
    entity.recommendations = d.recommendations;
    entity.salvageValue = d.salvageValue;
    entity.disposalCost = d.disposalCost;
    entity.replacementAssetId = d.replacementAssetId;
    entity.workOrderId = d.workOrderId;
    entity.approvedBy = d.approvedBy;
    entity.approvedAt = d.approvedAt;
    entity.createdBy = d.createdBy;
    return entity;
  }
}
