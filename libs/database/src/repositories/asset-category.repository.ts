import { Repository } from 'typeorm';
import type { AssetCategory, AssetCategoryApprovalStatus, AssetCategoryRepository } from '@aiopsxpert/domain';
import { AssetCategoryEntity } from '../entities/asset.entity';

export class AssetCategoryRepositoryImpl implements AssetCategoryRepository {
  constructor(private readonly repo: Repository<AssetCategoryEntity>) {}

  async save(category: AssetCategory): Promise<AssetCategory> {
    const entity = this.repo.create(category as Partial<AssetCategoryEntity>);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<AssetCategory | null> {
    const entity = await this.repo.findOne({ where: { tenantId, id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByName(tenantId: string, name: string): Promise<AssetCategory | null> {
    const entity = await this.repo.findOne({ where: { tenantId, name } });
    return entity ? this.toDomain(entity) : null;
  }

  async list(tenantId: string): Promise<AssetCategory[]> {
    const entities = await this.repo.find({ where: { tenantId } });
    return entities.map((entity) => this.toDomain(entity));
  }

  async findAll(tenantId: string): Promise<AssetCategory[]> {
    return this.list(tenantId);
  }

  async findByApprovalStatus(tenantId: string, status: AssetCategoryApprovalStatus): Promise<AssetCategory[]> {
    const entities = await this.repo.find({ where: { tenantId, approvalStatus: status } });
    return entities.map((e) => this.toDomain(e));
  }

  async updateApproval(
    tenantId: string,
    id: string,
    update: {
      approvalStatus: AssetCategoryApprovalStatus;
      regulatoryApprovals?: string[];
      approvedBy?: string;
      approvedAt?: Date;
    },
  ): Promise<AssetCategory> {
    await this.repo.update(
      { tenantId, id },
      {
        approvalStatus: update.approvalStatus,
        regulatoryApprovals: update.regulatoryApprovals ?? [],
        approvedBy: update.approvedBy,
        approvedAt: update.approvedAt,
      },
    );
    const updated = await this.repo.findOneOrFail({ where: { tenantId, id } });
    return this.toDomain(updated);
  }

  private toDomain(entity: AssetCategoryEntity): AssetCategory {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      industryType: entity.industryType as any,
      criticalityDefault: entity.criticalityDefault,
      approvalStatus: (entity.approvalStatus ?? 'active') as AssetCategoryApprovalStatus,
      regulatoryApprovals: entity.regulatoryApprovals ?? [],
      approvedBy: entity.approvedBy,
      approvedAt: entity.approvedAt,
    };
  }
}
