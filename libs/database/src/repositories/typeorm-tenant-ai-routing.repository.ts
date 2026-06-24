import { DataSource, Repository } from 'typeorm';
import {
  AiFeatureKey,
  TenantAiFeatureRouting,
  TenantAiRoutingRepository,
} from '@aiopsxpert/domain';
import { TenantAiFeatureRoutingEntity } from '../entities/tenant-ai-feature-routing.entity';

export class TypeOrmTenantAiRoutingRepository implements TenantAiRoutingRepository {
  constructor(
    private readonly repo: Repository<TenantAiFeatureRoutingEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async loadChain(tenantId: string, featureKey: AiFeatureKey): Promise<TenantAiFeatureRouting[]> {
    const entities = await this.repo.find({
      where: { tenantId, featureKey },
      order: { priority: 'ASC' },
    });
    return entities.map((e) => this.toModel(e));
  }

  async listByTenant(tenantId: string): Promise<TenantAiFeatureRouting[]> {
    const entities = await this.repo.find({
      where: { tenantId },
      order: { featureKey: 'ASC', priority: 'ASC' },
    });
    return entities.map((e) => this.toModel(e));
  }

  /**
   * Atomic replace — delete the existing chain for (tenant, feature) and insert the
   * new one in a single transaction. Prevents partial-state windows where the chain
   * has gaps that would cause requests to fail.
   */
  async replaceChain(
    tenantId: string,
    featureKey: AiFeatureKey,
    chain: TenantAiFeatureRouting[],
  ): Promise<void> {
    await this.dataSource.transaction(async (txn) => {
      const txnRepo = txn.getRepository(TenantAiFeatureRoutingEntity);
      await txnRepo.delete({ tenantId, featureKey });
      if (chain.length === 0) return;
      const rows = chain.map((step) => txnRepo.create({
        tenantId: step.tenantId,
        featureKey: step.featureKey,
        priority: step.priority,
        credentialId: step.credentialId,
        modelId: step.modelId,
        maxTokens: step.maxTokens,
        temperature: step.temperature,
      }));
      await txnRepo.save(rows);
    });
  }

  private toModel(e: TenantAiFeatureRoutingEntity): TenantAiFeatureRouting {
    return {
      tenantId: e.tenantId,
      featureKey: e.featureKey as AiFeatureKey,
      priority: e.priority,
      credentialId: e.credentialId,
      modelId: e.modelId,
      maxTokens: e.maxTokens,
      temperature: e.temperature !== null && e.temperature !== undefined ? Number(e.temperature) : undefined,
    };
  }
}
