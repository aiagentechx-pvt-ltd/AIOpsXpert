import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiKey, ApiKeyRepository } from '@aiopsxpert/domain';
import { ApiKeyEntity } from '../entities/api-key.entity';

@Injectable()
export class TypeOrmApiKeyRepository implements ApiKeyRepository {
  constructor(
    @InjectRepository(ApiKeyEntity)
    private readonly repository: Repository<ApiKeyEntity>
  ) {}

  private mapToDomain(entity: ApiKeyEntity): ApiKey {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      keyHash: entity.keyHash,
      prefix: entity.prefix,
      permissions: entity.permissions,
      scope: entity.scope,
      createdBy: entity.createdBy || '',
      createdAt: entity.createdAt,
      lastUsedAt: entity.lastUsedAt,
      expiresAt: entity.expiresAt,
      isActive: entity.isActive,
    };
  }

  async create(key: ApiKey): Promise<ApiKey> {
    const entity = this.repository.create(key);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByHash(keyHash: string): Promise<ApiKey | null> {
    const entity = await this.repository.findOne({ where: { keyHash, isActive: true } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByTenant(tenantId: string): Promise<ApiKey[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<ApiKey | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async revoke(tenantId: string, id: string): Promise<void> {
    await this.repository.update({ id, tenantId }, { isActive: false });
  }

  async updateLastUsed(tenantId: string, id: string): Promise<void> {
    await this.repository.update({ id, tenantId }, { lastUsedAt: new Date() });
  }
}
