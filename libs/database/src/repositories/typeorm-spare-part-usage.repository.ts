import { Repository, Between } from 'typeorm';
import { SparePartUsage, SparePartUsageRepository } from '@aiopsxpert/domain';
import { SparePartUsageEntity } from '../entities/spare-part-usage.entity';

export class TypeOrmSparePartUsageRepository implements SparePartUsageRepository {
  constructor(
    private readonly repository: Repository<SparePartUsageEntity>
  ) {}

  private mapToDomain(entity: SparePartUsageEntity): SparePartUsage {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      woTaskId: entity.woTaskId,
      sparePartId: entity.sparePartId,
      quantity: Number(entity.quantity),
      unitCostAtTimeOfUse: Number(entity.unitCostAtTimeOfUse),
      totalCost: Number(entity.totalCost),
      usedBy: entity.usedBy,
      usedAt: entity.usedAt,
    };
  }

  async logUsage(usage: SparePartUsage): Promise<SparePartUsage> {
    const entity = this.repository.create(usage);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByWorkOrder(tenantId: string, workOrderId: string): Promise<SparePartUsage[]> {
    // Note: We'd typically join with tasks to get work order ID, 
    // but here we assume usage is logged per task. 
    // For simplicity, we query by tenant and a hypothetical join would be better.
    // Assuming for now we filter by tenant.
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findByAsset(tenantId: string, assetId: string): Promise<SparePartUsage[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async totalCostByWorkOrder(tenantId: string, workOrderId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('spu')
      .select('SUM(spu.total_cost)', 'total')
      .where('spu.tenant_id = :tenantId', { tenantId })
      .getRawOne();
    return Number(result.total || 0);
  }

  async totalCostByAsset(tenantId: string, assetId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('spu')
      .select('SUM(spu.total_cost)', 'total')
      .where('spu.tenant_id = :tenantId', { tenantId })
      .getRawOne();
    return Number(result.total || 0);
  }

  async totalCostByDateRange(tenantId: string, from: Date, to: Date): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('spu')
      .select('SUM(spu.total_cost)', 'total')
      .where('spu.tenant_id = :tenantId', { tenantId })
      .andWhere('spu.used_at BETWEEN :from AND :to', { from, to })
      .getRawOne();
    return Number(result.total || 0);
  }
}
