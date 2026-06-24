import { Repository, MoreThanOrEqual } from 'typeorm';
import type { AssetHealthScore, AssetHealthRepository } from '@aiopsxpert/domain';
import { AssetHealthScoreEntity } from '../entities/asset-health-score.entity';

export class TypeOrmAssetHealthRepository implements AssetHealthRepository {
  constructor(private readonly repo: Repository<AssetHealthScoreEntity>) {}

  async save(score: AssetHealthScore): Promise<AssetHealthScore> {
    const entity = this.repo.create({
      id: score.id,
      tenantId: score.tenantId,
      assetId: score.assetId,
      score: score.score,
      riskBand: score.riskBand,
      components: score.components,
      computedAt: score.computedAt,
      validUntil: score.validUntil,
      modelVersion: score.modelVersion,
      lastCalculatedAt: score.computedAt,
    });
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findLatest(tenantId: string, assetId: string): Promise<AssetHealthScore | null> {
    const entity = await this.repo.findOne({
      where: { tenantId, assetId },
      order: { computedAt: 'DESC' },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findHistory(tenantId: string, assetId: string, days: number): Promise<AssetHealthScore[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const entities = await this.repo.find({
      where: { tenantId, assetId, computedAt: MoreThanOrEqual(since) },
      order: { computedAt: 'DESC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findPortfolio(tenantId: string, siteId?: string): Promise<AssetHealthScore[]> {
    const qb = this.repo
      .createQueryBuilder('ahs')
      .distinctOn(['ahs.assetId'])
      .where('ahs.tenantId = :tenantId', { tenantId })
      .orderBy('ahs.assetId')
      .addOrderBy('ahs.computedAt', 'DESC');

    const entities = await qb.getMany();
    return entities.map((e) => this.toDomain(e));
  }

  private toDomain(e: AssetHealthScoreEntity): AssetHealthScore {
    return {
      id: e.id,
      tenantId: e.tenantId,
      assetId: e.assetId,
      score: e.score,
      riskBand: e.riskBand,
      components: e.components ?? [],
      computedAt: e.computedAt,
      validUntil: e.validUntil,
      modelVersion: e.modelVersion ?? '1.0',
    };
  }
}
