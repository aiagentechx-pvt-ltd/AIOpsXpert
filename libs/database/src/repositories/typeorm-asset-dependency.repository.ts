import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AssetDependency,
  AssetDependencyRepository,
} from '@aiopsxpert/domain';
import { AssetDependencyEntity } from '../entities/asset-dependency.entity';

@Injectable()
export class TypeOrmAssetDependencyRepository implements AssetDependencyRepository {
  constructor(
    @InjectRepository(AssetDependencyEntity)
    private readonly repository: Repository<AssetDependencyEntity>,
  ) {}

  async findById(tenantId: string, id: string): Promise<AssetDependency | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findOutgoing(tenantId: string, sourceAssetId: string): Promise<AssetDependency[]> {
    const entities = await this.repository.find({
      where: { tenantId, sourceAssetId, isDeleted: false },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findIncoming(tenantId: string, dependentAssetId: string): Promise<AssetDependency[]> {
    const entities = await this.repository.find({
      where: { tenantId, dependentAssetId, isDeleted: false },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findAllByTenant(tenantId: string): Promise<AssetDependency[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async save(dep: AssetDependency): Promise<AssetDependency> {
    const entity = this.toEntity(dep);
    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  async softDelete(tenantId: string, id: string): Promise<void> {
    await this.repository.update(
      { tenantId, id },
      { isDeleted: true, deletedAt: new Date() },
    );
  }

  private toDomain(entity: AssetDependencyEntity): AssetDependency {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      sourceAssetId: entity.sourceAssetId,
      dependentAssetId: entity.dependentAssetId,
      dependencyType: entity.dependencyType,
      criticality: entity.criticality,
      notes: entity.notes,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private toEntity(d: AssetDependency): AssetDependencyEntity {
    const entity = new AssetDependencyEntity();
    entity.id = d.id;
    entity.tenantId = d.tenantId;
    entity.sourceAssetId = d.sourceAssetId;
    entity.dependentAssetId = d.dependentAssetId;
    entity.dependencyType = d.dependencyType;
    entity.criticality = d.criticality;
    entity.notes = d.notes;
    return entity;
  }
}
