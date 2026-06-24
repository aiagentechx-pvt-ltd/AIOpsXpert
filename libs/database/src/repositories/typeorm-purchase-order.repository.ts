import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PurchaseOrder, PurchaseOrderRepository, PurchaseOrderStatus } from '@aiopsxpert/domain';
import { PurchaseOrderEntity } from '../entities/purchase-order.entity';

@Injectable()
export class TypeOrmPurchaseOrderRepository implements PurchaseOrderRepository {
  constructor(
    @InjectRepository(PurchaseOrderEntity)
    private readonly repository: Repository<PurchaseOrderEntity>
  ) {}

  private mapToDomain(entity: PurchaseOrderEntity): PurchaseOrder {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      vendorId: entity.vendorId,
      status: entity.status,
      items: entity.items,
      subTotal: Number(entity.subTotal),
      gstAmount: Number(entity.gstAmount),
      totalCost: Number(entity.totalCost),
      createdBy: entity.createdBy || '',
      createdAt: entity.createdAt,
      approvedBy: entity.approvedBy,
      approvedAt: entity.approvedAt,
      expectedDeliveryDate: entity.expectedDeliveryDate,
      notes: entity.notes,
      gstRate: entity.gstRate ? Number(entity.gstRate) : undefined,
    };
  }

  async create(order: PurchaseOrder): Promise<PurchaseOrder> {
    const entity = this.repository.create(order);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<PurchaseOrder[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<PurchaseOrder | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async updateStatus(
    tenantId: string,
    id: string,
    status: PurchaseOrderStatus,
    approvedBy?: string
  ): Promise<PurchaseOrder> {
    const update: any = { status };
    if (approvedBy) {
      update.approvedBy = approvedBy;
      update.approvedAt = new Date();
    }
    await this.repository.update({ id, tenantId }, update);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('PurchaseOrder not found');
    return updated;
  }

  async findByVendor(tenantId: string, vendorId: string): Promise<PurchaseOrder[]> {
    const entities = await this.repository.find({ where: { tenantId, vendorId } });
    return entities.map(e => this.mapToDomain(e));
  }
}
