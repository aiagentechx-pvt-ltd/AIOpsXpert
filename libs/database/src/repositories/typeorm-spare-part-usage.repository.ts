import { Brackets, Repository, SelectQueryBuilder } from 'typeorm';
import { SparePartUsage, SparePartUsageRepository } from '@aiopsxpert/domain';
import { SparePartUsageEntity } from '../entities/spare-part-usage.entity';
import { WoTaskEntity } from '../entities/task.entity';
import { WorkOrderAssetEntity } from '../entities/work-order.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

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
    const saved = await inUnitOfWork(this.repository, (repository) => repository.save(entity));
    return this.mapToDomain(saved);
  }

  async findByWorkOrder(tenantId: string, workOrderId: string): Promise<SparePartUsage[]> {
    const entities = await this.usageOnWorkOrder(tenantId, workOrderId).getMany();
    return entities.map(e => this.mapToDomain(e));
  }

  async findByAsset(tenantId: string, assetId: string): Promise<SparePartUsage[]> {
    const entities = await this.usageOnAsset(tenantId, assetId).getMany();
    return entities.map(e => this.mapToDomain(e));
  }

  async totalCostByWorkOrder(tenantId: string, workOrderId: string): Promise<number> {
    return this.sumTotalCost(this.usageOnWorkOrder(tenantId, workOrderId));
  }

  async totalCostByAsset(tenantId: string, assetId: string): Promise<number> {
    return this.sumTotalCost(this.usageOnAsset(tenantId, assetId));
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

  private usageOnWorkOrder(tenantId: string, workOrderId: string): SelectQueryBuilder<SparePartUsageEntity> {
    return this.usageOnTasks(tenantId).andWhere('task.workOrderId = :workOrderId', { workOrderId });
  }

  /**
   * A task without an asset counts for its work order's only asset. With several assets on the work order,
   * nobody can tell which one used the part.
   */
  private usageOnAsset(tenantId: string, assetId: string): SelectQueryBuilder<SparePartUsageEntity> {
    return this.usageOnTasks(tenantId).andWhere(
      new Brackets((condition) =>
        condition
          .where('task.assetId = :assetId', { assetId })
          .orWhere(`task.assetId IS NULL AND task.workOrderId IN ${this.workOrdersOfOneAsset().getQuery()}`)
      )
    );
  }

  /** The work orders linked to the asset `:assetId` of `:tenantId` and to no other one. The outer query sets both. */
  private workOrdersOfOneAsset(): SelectQueryBuilder<WorkOrderAssetEntity> {
    return this.repository.manager
      .createQueryBuilder()
      .subQuery()
      .select('link.workOrderId')
      .from(WorkOrderAssetEntity, 'link')
      .where('link.tenantId = :tenantId')
      .andWhere('link.isDeleted = false')
      .groupBy('link.workOrderId')
      // The two are equal only when every link names the same asset.
      .having('MIN(link.assetId) = :assetId AND MAX(link.assetId) = :assetId');
  }

  /** A usage names only its task, so the task says on which asset and work order the part was used. */
  private usageOnTasks(tenantId: string): SelectQueryBuilder<SparePartUsageEntity> {
    return this.repository
      .createQueryBuilder('usage')
      .innerJoin(WoTaskEntity, 'task', 'task.id = usage.woTaskId AND task.tenantId = usage.tenantId AND task.isDeleted = false')
      .where('usage.tenantId = :tenantId', { tenantId })
      .andWhere('usage.isDeleted = false');
  }

  private async sumTotalCost(usageQuery: SelectQueryBuilder<SparePartUsageEntity>): Promise<number> {
    // The sum of no rows is NULL.
    const result = await usageQuery.select('SUM(usage.totalCost)', 'total').getRawOne<{ total: string | null }>();
    return Number(result?.total ?? 0);
  }
}
