import { Repository } from 'typeorm';
import {
  TenantAiCredential,
  TenantAiCredentialRepository,
  AiProviderName,
} from '@aiopsxpert/domain';
import { TenantAiCredentialEntity } from '../entities/tenant-ai-credential.entity';

export class TypeOrmTenantAiCredentialRepository implements TenantAiCredentialRepository {
  constructor(
    private readonly repo: Repository<TenantAiCredentialEntity>,
  ) {}

  async findById(tenantId: string, id: string): Promise<TenantAiCredential | null> {
    const entity = await this.repo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.toModel(entity) : null;
  }

  async listByTenant(tenantId: string): Promise<TenantAiCredential[]> {
    const entities = await this.repo.find({
      where: { tenantId, isDeleted: false },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => this.toModel(e));
  }

  async upsert(credential: TenantAiCredential): Promise<TenantAiCredential> {
    const existing = credential.id
      ? await this.repo.findOne({ where: { tenantId: credential.tenantId, id: credential.id } })
      : null;

    if (existing) {
      existing.provider = credential.provider;
      existing.accountLabel = credential.accountLabel;
      existing.apiKeyCiphertext = credential.apiKeyCiphertext;
      existing.endpointUrl = credential.endpointUrl;
      existing.organizationId = credential.organizationId;
      existing.isByok = credential.isByok;
      existing.isActive = credential.isActive;
      existing.costCapMonthly = credential.costCapMonthly;
      existing.rotatedAt = credential.rotatedAt;
      await this.repo.save(existing);
      return this.toModel(existing);
    }

    const entity = this.repo.create({
      tenantId: credential.tenantId,
      provider: credential.provider,
      accountLabel: credential.accountLabel,
      apiKeyCiphertext: credential.apiKeyCiphertext,
      endpointUrl: credential.endpointUrl,
      organizationId: credential.organizationId,
      isByok: credential.isByok,
      isActive: credential.isActive,
      costCapMonthly: credential.costCapMonthly,
      rotatedAt: credential.rotatedAt,
    });
    await this.repo.save(entity);
    return this.toModel(entity);
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repo.update({ tenantId, id }, { isDeleted: true, deletedAt: new Date() });
  }

  async markRotated(tenantId: string, id: string, ciphertext: Buffer): Promise<void> {
    await this.repo.update({ tenantId, id }, {
      apiKeyCiphertext: ciphertext,
      rotatedAt: new Date(),
    });
  }

  private toModel(e: TenantAiCredentialEntity): TenantAiCredential {
    return {
      id: e.id,
      tenantId: e.tenantId,
      provider: e.provider as AiProviderName,
      accountLabel: e.accountLabel,
      apiKeyCiphertext: e.apiKeyCiphertext,
      endpointUrl: e.endpointUrl,
      organizationId: e.organizationId,
      isByok: e.isByok,
      isActive: e.isActive,
      costCapMonthly: e.costCapMonthly !== null && e.costCapMonthly !== undefined ? Number(e.costCapMonthly) : undefined,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      rotatedAt: e.rotatedAt,
    };
  }
}
