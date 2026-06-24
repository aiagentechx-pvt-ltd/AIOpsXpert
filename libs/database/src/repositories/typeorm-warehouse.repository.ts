import { Repository } from 'typeorm';
import {
  StockLot,
  StockLotRepository,
  StockMovement,
  StockMovementRepository,
  WarehouseLocation,
  WarehouseLocationRepository,
} from '@aiopsxpert/domain';
import { StockLotEntity, StockMovementEntity, WarehouseLocationEntity } from '../entities/warehouse.entity';

export class TypeOrmWarehouseLocationRepository implements WarehouseLocationRepository {
  constructor(private readonly repository: Repository<WarehouseLocationEntity>) {}

  private mapToDomain(entity: WarehouseLocationEntity): WarehouseLocation {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      topologyNodeId: entity.topologyNodeId,
      code: entity.code,
      name: entity.name,
      capacityUnits: entity.capacityUnits !== undefined && entity.capacityUnits !== null ? Number(entity.capacityUnits) : undefined,
      locationTagValue: entity.locationTagValue,
      locationTagType: entity.locationTagType,
      isActive: entity.isActive,
    };
  }

  async create(location: Omit<WarehouseLocation, 'id'>): Promise<WarehouseLocation> {
    const entity = this.repository.create(location);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<WarehouseLocation[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<WarehouseLocation | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByTopologyNode(tenantId: string, topologyNodeId: string): Promise<WarehouseLocation[]> {
    const entities = await this.repository.find({ where: { tenantId, topologyNodeId } });
    return entities.map((e) => this.mapToDomain(e));
  }
}

export class TypeOrmStockLotRepository implements StockLotRepository {
  constructor(private readonly repository: Repository<StockLotEntity>) {}

  private mapToDomain(entity: StockLotEntity): StockLot {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      materialId: entity.materialId,
      materialVariantId: entity.materialVariantId,
      batchId: entity.batchId,
      warehouseType: entity.warehouseType,
      warehouseLocationId: entity.warehouseLocationId,
      topologyNodeId: entity.topologyNodeId,
      assetId: entity.assetId,
      quantityOnHand: Number(entity.quantityOnHand),
      reservedQuantity: Number(entity.reservedQuantity),
      qualityStatus: entity.qualityStatus,
      status: entity.status,
      rfidTagId: entity.rfidTagId,
      nfcTagId: entity.nfcTagId,
      serializedCode: entity.serializedCode,
    };
  }

  async create(lot: Omit<StockLot, 'id'>): Promise<StockLot> {
    const entity = this.repository.create(lot);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<StockLot | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByMaterial(tenantId: string, materialId: string, materialVariantId?: string): Promise<StockLot[]> {
    const where: Record<string, unknown> = { tenantId, materialId };
    if (materialVariantId) where.materialVariantId = materialVariantId;
    const entities = await this.repository.find({ where });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findPickCandidates(tenantId: string, materialId: string, materialVariantId?: string): Promise<StockLot[]> {
    const qb = this.repository
      .createQueryBuilder('lot')
      .where('lot.tenant_id = :tenantId', { tenantId })
      .andWhere('lot.material_id = :materialId', { materialId })
      .andWhere('lot.status = :status', { status: 'open' })
      .andWhere('lot.quality_status = :qualityStatus', { qualityStatus: 'unrestricted' })
      .andWhere('lot.quantity_on_hand > lot.reserved_quantity')
      .andWhere('lot.is_deleted = false');

    if (materialVariantId) {
      qb.andWhere('lot.material_variant_id = :materialVariantId', { materialVariantId });
    } else {
      qb.andWhere('lot.material_variant_id IS NULL');
    }

    const entities = await qb.getMany();
    return entities.map((e) => this.mapToDomain(e));
  }

  async applyQuantityDelta(tenantId: string, id: string, quantityDelta: number, reservedDelta = 0): Promise<StockLot> {
    await this.repository
      .createQueryBuilder()
      .update(StockLotEntity)
      .set({
        quantityOnHand: () => `quantity_on_hand + ${quantityDelta}`,
        reservedQuantity: () => `reserved_quantity + ${reservedDelta}`,
      })
      .where('id = :id AND tenant_id = :tenantId', { id, tenantId })
      .execute();

    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('StockLot not found');
    return updated;
  }

  async updateQualityStatus(tenantId: string, id: string, qualityStatus: StockLot['qualityStatus']): Promise<StockLot> {
    await this.repository.update({ id, tenantId }, { qualityStatus });
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('StockLot not found');
    return updated;
  }
}

export class TypeOrmStockMovementRepository implements StockMovementRepository {
  constructor(private readonly repository: Repository<StockMovementEntity>) {}

  private mapToDomain(entity: StockMovementEntity): StockMovement {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      movementType: entity.movementType,
      materialId: entity.materialId,
      materialVariantId: entity.materialVariantId,
      stockLotId: entity.stockLotId,
      quantity: Number(entity.quantity),
      fromLocationId: entity.fromLocationId,
      toLocationId: entity.toLocationId,
      referenceType: entity.referenceType,
      referenceId: entity.referenceId,
      reason: entity.reason,
      captureMethod: entity.captureMethod,
      capturedTagValue: entity.capturedTagValue,
      occurredAt: entity.occurredAt,
      createdBy: entity.createdBy ?? '',
    };
  }

  async create(movement: Omit<StockMovement, 'id'>): Promise<StockMovement> {
    const entity = this.repository.create(movement);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string, from?: Date, to?: Date): Promise<StockMovement[]> {
    const qb = this.repository.createQueryBuilder('m').where('m.tenant_id = :tenantId', { tenantId });
    if (from) qb.andWhere('m.occurred_at >= :from', { from });
    if (to) qb.andWhere('m.occurred_at <= :to', { to });
    const entities = await qb.getMany();
    return entities.map((e) => this.mapToDomain(e));
  }

  async findByStockLot(tenantId: string, stockLotId: string): Promise<StockMovement[]> {
    const entities = await this.repository.find({ where: { tenantId, stockLotId } });
    return entities.map((e) => this.mapToDomain(e));
  }

  async findByMaterial(tenantId: string, materialId: string, from?: Date, to?: Date): Promise<StockMovement[]> {
    const qb = this.repository
      .createQueryBuilder('m')
      .where('m.tenant_id = :tenantId', { tenantId })
      .andWhere('m.material_id = :materialId', { materialId });
    if (from) qb.andWhere('m.occurred_at >= :from', { from });
    if (to) qb.andWhere('m.occurred_at <= :to', { to });
    const entities = await qb.getMany();
    return entities.map((e) => this.mapToDomain(e));
  }
}
