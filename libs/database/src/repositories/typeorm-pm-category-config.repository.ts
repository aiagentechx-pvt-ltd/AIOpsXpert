import { Repository } from 'typeorm';
import { PmCategoryConfig } from '@aiopsxpert/domain';
import { PmCategoryConfigEntity } from '../entities/pm-category-config.entity';

export interface PmCategoryConfigRepository {
  findByTenantId(tenantId: string): Promise<PmCategoryConfig[]>;
  save(config: PmCategoryConfig): Promise<PmCategoryConfig>;
}

export class TypeOrmPmCategoryConfigRepository implements PmCategoryConfigRepository {
  constructor(
    private readonly repository: Repository<PmCategoryConfigEntity>
  ) {}

  async findByTenantId(tenantId: string): Promise<PmCategoryConfig[]> {
    const entities = await this.repository.find({
      where: { tenantId, isDeleted: false, isActive: true }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async save(config: PmCategoryConfig): Promise<PmCategoryConfig> {
    const entity = this.mapToEntity(config);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  private mapToDomain(entity: PmCategoryConfigEntity): PmCategoryConfig {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      code: entity.code,
      name: entity.name,
      industryType: entity.industryType,
      isCustom: entity.isCustom,
      isActive: entity.isActive
    };
  }

  private mapToEntity(domain: PmCategoryConfig): Partial<PmCategoryConfigEntity> {
    return {
      id: domain.id,
      tenantId: domain.tenantId,
      code: domain.code,
      name: domain.name,
      industryType: domain.industryType,
      isCustom: domain.isCustom,
      isActive: domain.isActive
    };
  }
}
