import { Repository } from 'typeorm';
import {
  AiProviderName,
  ProviderMaster,
  ProviderMasterRepository,
} from '@aiopsxpert/domain';
import { ProviderMasterEntity } from '../entities/provider-master.entity';

export class TypeOrmProviderMasterRepository implements ProviderMasterRepository {
  constructor(private readonly repo: Repository<ProviderMasterEntity>) {}

  async list(includeInactive = false): Promise<ProviderMaster[]> {
    const where = includeInactive ? {} : { isActive: true };
    const entities = await this.repo.find({ where, order: { sortOrder: 'ASC' } });
    return entities.map((e) => this.toModel(e));
  }

  async findById(id: AiProviderName): Promise<ProviderMaster | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toModel(entity) : null;
  }

  private toModel(e: ProviderMasterEntity): ProviderMaster {
    return {
      id: e.id as AiProviderName,
      displayName: e.displayName,
      adapterClass: e.adapterClass,
      defaultEndpoint: e.defaultEndpoint,
      supportsStreaming: e.supportsStreaming,
      supportsTools: e.supportsTools,
      supportsEmbeddings: e.supportsEmbeddings,
      requiresEndpoint: e.requiresEndpoint,
      docUrl: e.docUrl,
      logoUrl: e.logoUrl,
      sortOrder: e.sortOrder,
      isActive: e.isActive,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }
}
