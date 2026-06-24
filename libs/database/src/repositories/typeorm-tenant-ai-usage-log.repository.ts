import { Repository } from 'typeorm';
import {
  AiFeatureKey,
  AiUsageStatus,
  TenantAiUsageLog,
  TenantAiUsageLogRepository,
} from '@aiopsxpert/domain';
import { TenantAiUsageLogEntity } from '../entities/tenant-ai-usage-log.entity';

export class TypeOrmTenantAiUsageLogRepository implements TenantAiUsageLogRepository {
  constructor(
    private readonly repo: Repository<TenantAiUsageLogEntity>,
  ) {}

  async append(entry: Omit<TenantAiUsageLog, 'id'>): Promise<TenantAiUsageLog> {
    const entity = this.repo.create({
      tenantId: entry.tenantId,
      credentialId: entry.credentialId,
      featureKey: entry.featureKey,
      modelId: entry.modelId,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      costUsd: entry.costUsd,
      latencyMs: entry.latencyMs,
      status: entry.status,
      requestId: entry.requestId,
      createdAt: entry.createdAt,
    });
    const saved = await this.repo.save(entity);
    return this.toModel(saved);
  }

  /**
   * Sum cost_usd for a credential since the start of the current month (UTC). Used
   * by the router on every call to enforce `cost_cap_monthly`. Reads from the
   * (credential_id, created_at) index so it stays cheap even at 10M+ rows.
   */
  async monthToDateCost(tenantId: string, credentialId: string): Promise<number> {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const result = await this.repo
      .createQueryBuilder('u')
      .select('COALESCE(SUM(u.cost_usd), 0)', 'total')
      .where('u.tenant_id = :tenantId', { tenantId })
      .andWhere('u.credential_id = :credentialId', { credentialId })
      .andWhere('u.created_at >= :startOfMonth', { startOfMonth })
      .andWhere("u.status = 'success'")
      .getRawOne<{ total: string }>();

    return Number(result?.total ?? 0);
  }

  async recent(tenantId: string, limit: number): Promise<TenantAiUsageLog[]> {
    const entities = await this.repo.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return entities.map((e) => this.toModel(e));
  }

  private toModel(e: TenantAiUsageLogEntity): TenantAiUsageLog {
    return {
      id: Number(e.id),
      tenantId: e.tenantId,
      credentialId: e.credentialId,
      featureKey: e.featureKey as AiFeatureKey,
      modelId: e.modelId,
      promptTokens: e.promptTokens,
      completionTokens: e.completionTokens,
      costUsd: e.costUsd !== null && e.costUsd !== undefined ? Number(e.costUsd) : undefined,
      latencyMs: e.latencyMs,
      status: e.status as AiUsageStatus,
      requestId: e.requestId,
      createdAt: e.createdAt,
    };
  }
}
