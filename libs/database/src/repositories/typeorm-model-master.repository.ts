import { Repository } from 'typeorm';
import {
  AiFeatureKey,
  AiModelModality,
  AiProviderName,
  ModelMaster,
  ModelMasterRepository,
} from '@aiopsxpert/domain';
import { ModelMasterEntity } from '../entities/model-master.entity';

export class TypeOrmModelMasterRepository implements ModelMasterRepository {
  constructor(private readonly repo: Repository<ModelMasterEntity>) {}

  async listByProvider(providerId: AiProviderName, includeInactive = false): Promise<ModelMaster[]> {
    const where = includeInactive ? { providerId } : { providerId, isActive: true };
    const entities = await this.repo.find({ where, order: { sortOrder: 'ASC' } });
    return entities.map((e) => this.toModel(e));
  }

  async listAll(includeInactive = false): Promise<ModelMaster[]> {
    const where = includeInactive ? {} : { isActive: true };
    const entities = await this.repo.find({ where, order: { providerId: 'ASC', sortOrder: 'ASC' } });
    return entities.map((e) => this.toModel(e));
  }

  async findById(modelId: string): Promise<ModelMaster | null> {
    const entity = await this.repo.findOne({ where: { id: modelId } });
    return entity ? this.toModel(entity) : null;
  }

  /**
   * `recommended_features` is a Postgres text[]. Use the `@>` array-contains operator
   * to find rows whose array includes the requested feature key. Falls back to all
   * active chat models sorted by sort_order if no rows have the recommendation set.
   */
  async recommendedForFeature(featureKey: AiFeatureKey): Promise<ModelMaster[]> {
    const recommended = await this.repo
      .createQueryBuilder('m')
      .where('m.is_active = true')
      .andWhere('m.recommended_features @> ARRAY[:feature]::text[]', { feature: featureKey })
      .orderBy('m.sort_order', 'ASC')
      .getMany();

    if (recommended.length > 0) {
      return recommended.map((e) => this.toModel(e));
    }

    // Fallback: any active chat model.
    const fallback = await this.repo.find({
      where: { isActive: true, modality: 'chat' },
      order: { sortOrder: 'ASC' },
    });
    return fallback.map((e) => this.toModel(e));
  }

  private toModel(e: ModelMasterEntity): ModelMaster {
    return {
      id: e.id,
      providerId: e.providerId as AiProviderName,
      displayName: e.displayName,
      inputPer1mUsd: Number(e.inputPer1mUsd),
      outputPer1mUsd: Number(e.outputPer1mUsd),
      contextWindow: e.contextWindow,
      modality: e.modality as AiModelModality,
      recommendedFeatures: (e.recommendedFeatures ?? []) as AiFeatureKey[],
      defaultMaxTokens: e.defaultMaxTokens,
      defaultTemperature:
        e.defaultTemperature !== null && e.defaultTemperature !== undefined ? Number(e.defaultTemperature) : undefined,
      deprecatedAt: e.deprecatedAt,
      sortOrder: e.sortOrder,
      isActive: e.isActive,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }
}
