import { Repository } from 'typeorm';
import { SparePart, SparePartRepository, ValidationError } from '@aiopsxpert/domain';
import { SparePartEntity } from '../entities/spare-part.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';
import { updateKeepingIdentity } from './safe-updates';

export class TypeOrmSparePartRepository implements SparePartRepository {
  constructor(
    private readonly repository: Repository<SparePartEntity>
  ) {}

  private mapToDomain(entity: SparePartEntity): SparePart {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      partNumber: entity.partNumber,
      category: entity.category,
      siteId: entity.siteId,
      currentStock: Number(entity.currentStock),
      minStock: Number(entity.minStock),
      maxStock: Number(entity.maxStock),
      unitCost: Number(entity.unitCost),
      unitOfMeasure: entity.unitOfMeasure,
      reorderPoint: Number(entity.reorderPoint),
      leadTimeDays: entity.leadTimeDays,
      preferredVendorId: entity.preferredVendorId,
      isActive: entity.isActive,
    };
  }

  async create(part: SparePart): Promise<SparePart> {
    const entity = this.repository.create(part);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<SparePart[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<SparePart | null> {
    const entity = await inUnitOfWork(this.repository, (repository) => repository.findOne({ where: { id, tenantId } }));
    return entity ? this.mapToDomain(entity) : null;
  }

  async findBySite(tenantId: string, siteId: string): Promise<SparePart[]> {
    const entities = await this.repository.find({ where: { tenantId, siteId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findLowStock(tenantId: string): Promise<SparePart[]> {
    const entities = await this.repository
      .createQueryBuilder('sp')
      .where('sp.tenant_id = :tenantId', { tenantId })
      .andWhere('sp.current_stock <= sp.min_stock')
      .andWhere('sp.is_active = true')
      .getMany();
    return entities.map(e => this.mapToDomain(e));
  }

  async takeStock(tenantId: string, id: string, quantity: number): Promise<SparePart | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      // One transaction, so that nobody else changes the stock before it is read back.
      repository.manager.transaction(async (manager) => {
        const result = await manager
          .createQueryBuilder()
          .update(SparePartEntity)
          .set({ currentStock: () => 'current_stock - :quantity' })
          .where('id = :id AND tenant_id = :tenantId AND is_deleted = false', { id, tenantId })
          .andWhere('current_stock >= :quantity', { quantity })
          .execute();
        return result.affected === 1 ? manager.findOneBy(SparePartEntity, { id, tenantId }) : null;
      })
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async adjustStock(tenantId: string, id: string, quantityDelta: number): Promise<SparePart> {
    // The quantity can come from a request that was not checked, and the database would store NaN as the stock.
    if (!Number.isFinite(quantityDelta)) throw new ValidationError(`Stock of part ${id} cannot change by ${quantityDelta}`);

    const updated = await inUnitOfWork(this.repository, async (repository) => {
      await repository
        .createQueryBuilder()
        .update(SparePartEntity)
        .set({ currentStock: () => 'current_stock + :quantityDelta' })
        .where('id = :id AND tenant_id = :tenantId', { id, tenantId, quantityDelta })
        .execute();
      return repository.findOneBy({ id, tenantId });
    });
    if (!updated) throw new Error('SparePart not found');
    return this.mapToDomain(updated);
  }

  async update(tenantId: string, id: string, updates: Partial<Omit<SparePart, 'id' | 'tenantId'>>): Promise<SparePart> {
    await updateKeepingIdentity(this.repository, { id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('SparePart not found');
    return updated;
  }
}
