import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FeatureFlag, FeatureFlagRepository } from '@aiopsxpert/domain';
import { FeatureFlagEntity } from '../entities/feature-flag.entity';

@Injectable()
export class TypeOrmFeatureFlagRepository implements FeatureFlagRepository {
  constructor(
    @InjectRepository(FeatureFlagEntity)
    private readonly repository: Repository<FeatureFlagEntity>
  ) {}

  private mapToDomain(entity: FeatureFlagEntity): FeatureFlag {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      featureKey: entity.featureKey,
      isEnabled: entity.isEnabled,
      enabledForPercentage: entity.enabledForPercentage,
      enabledForTenants: entity.enabledForTenants,
    };
  }

  async findByTenant(tenantId: string): Promise<FeatureFlag[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findByKey(tenantId: string, featureKey: string): Promise<FeatureFlag | null> {
    const entity = await this.repository.findOne({ where: { tenantId, featureKey } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async upsert(flag: FeatureFlag): Promise<FeatureFlag> {
    const existing = await this.repository.findOne({ where: { tenantId: flag.tenantId, featureKey: flag.featureKey } });
    if (existing) {
      await this.repository.update(existing.id, { 
        isEnabled: flag.isEnabled,
        enabledForPercentage: flag.enabledForPercentage,
        enabledForTenants: flag.enabledForTenants
      });
      return { ...flag, id: existing.id };
    } else {
      const entity = this.repository.create(flag);
      const saved = await this.repository.save(entity);
      return this.mapToDomain(saved);
    }
  }

  async toggleGlobal(featureKey: string, isEnabled: boolean): Promise<void> {
    await this.repository.update({ featureKey }, { isEnabled });
  }
}
