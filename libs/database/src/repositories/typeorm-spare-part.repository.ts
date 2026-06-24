import { Repository } from 'typeorm';
import { SparePart, SparePartRepository } from '@aiopsxpert/domain';
import { SparePartEntity } from '../entities/spare-part.entity';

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
    const entity = await this.repository.findOne({ where: { id, tenantId } });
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

  async adjustStock(tenantId: string, id: string, quantityDelta: number): Promise<SparePart> {
    await this.repository
      .createQueryBuilder()
      .update(SparePartEntity)
      .set({ currentStock: () => `current_stock + ${quantityDelta}` })
      .where('id = :id AND tenant_id = :tenantId', { id, tenantId })
      .execute();
    
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('SparePart not found');
    return updated;
  }

  async update(tenantId: string, id: string, updates: Partial<Omit<SparePart, 'id' | 'tenantId'>>): Promise<SparePart> {
    await this.repository.update({ id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('SparePart not found');
    return updated;
  }
}
