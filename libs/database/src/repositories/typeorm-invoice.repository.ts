import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Invoice, InvoiceLineItem, InvoiceRepository, InvoiceStatus } from '@aiopsxpert/domain';
import { InvoiceEntity } from '../entities/invoice.entity';
import { InvoiceLineItemEntity } from '../entities/invoice-line-item.entity';

/** TypeORM's update leaves a column alone when it is given undefined. */
const SQL_NULL = () => 'NULL';

@Injectable()
export class TypeOrmInvoiceRepository implements InvoiceRepository {
  constructor(
    @InjectRepository(InvoiceEntity)
    private readonly invoiceRepo: Repository<InvoiceEntity>,
    @InjectRepository(InvoiceLineItemEntity)
    private readonly lineItemRepo: Repository<InvoiceLineItemEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<Invoice | null> {
    const entity = await this.invoiceRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    if (!entity) return null;
    const lineItems = await this.lineItemRepo.find({ where: { tenantId, invoiceId: id, isDeleted: false } });
    return this.mapToDomain(entity, lineItems);
  }

  async findByVendor(tenantId: string, vendorId: string): Promise<Invoice[]> {
    const entities = await this.invoiceRepo.find({
      where: { tenantId, vendorId, isDeleted: false },
      order: { createdAt: 'DESC' }
    });
    return Promise.all(entities.map(async e => {
      const lineItems = await this.lineItemRepo.find({ where: { tenantId, invoiceId: e.id, isDeleted: false } });
      return this.mapToDomain(e, lineItems);
    }));
  }

  async findByContract(tenantId: string, contractId: string): Promise<Invoice[]> {
    const entities = await this.invoiceRepo.find({
      where: { tenantId, contractId, isDeleted: false },
      order: { createdAt: 'DESC' }
    });
    return Promise.all(entities.map(async e => {
      const lineItems = await this.lineItemRepo.find({ where: { tenantId, invoiceId: e.id, isDeleted: false } });
      return this.mapToDomain(e, lineItems);
    }));
  }

  async listAll(tenantId: string, status?: InvoiceStatus): Promise<Invoice[]> {
    const where: any = { tenantId, isDeleted: false };
    if (status) where.status = status;
    const entities = await this.invoiceRepo.find({ where, order: { createdAt: 'DESC' } });
    return Promise.all(entities.map(async e => {
      const lineItems = await this.lineItemRepo.find({ where: { tenantId, invoiceId: e.id, isDeleted: false } });
      return this.mapToDomain(e, lineItems);
    }));
  }

  async save(invoice: Invoice): Promise<Invoice> {
    const entity = this.mapToEntity(invoice);
    const saved = await this.invoiceRepo.save(entity);

    // Save line items if present
    if (invoice.lineItems && invoice.lineItems.length > 0) {
      // Remove old line items
      await this.lineItemRepo.delete({ invoiceId: saved.id, tenantId: invoice.tenantId });
      // Insert new ones
      const lineItemEntities = invoice.lineItems.map(li => this.mapLineItemToEntity(li, saved.id, invoice.tenantId));
      await this.lineItemRepo.save(lineItemEntities);
    }

    return this.findById(invoice.tenantId, saved.id) as Promise<Invoice>;
  }

  async updateStatus(tenantId: string, id: string, status: InvoiceStatus, notes?: string): Promise<Invoice> {
    const update: any = { status };
    if (status === InvoiceStatus.Paid) update.paidAt = new Date();
    if (status === InvoiceStatus.Approved) update.approvedAt = new Date();
    
    await this.invoiceRepo.update({ tenantId, id }, update);
    return this.findById(tenantId, id) as Promise<Invoice>;
  }

  async reopen(tenantId: string, id: string): Promise<boolean> {
    const result = await this.invoiceRepo.update(
      { tenantId, id, status: InvoiceStatus.Paid, isDeleted: false },
      { status: InvoiceStatus.Approved, paidAt: SQL_NULL }
    );
    return result.affected === 1;
  }

  async create(invoice: Invoice): Promise<Invoice> {
    return this.save(invoice);
  }

  private mapToDomain(entity: InvoiceEntity, lineItemEntities: InvoiceLineItemEntity[]): Invoice {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      vendorId: entity.vendorId,
      contractId: entity.contractId,
      invoiceNumber: entity.invoiceNumber,
      status: entity.status,
      totalAmount: Number(entity.totalAmount),
      currency: entity.currency,
      attachmentUrl: entity.attachmentUrl,
      submittedAt: entity.submittedAt,
      approvedAt: entity.approvedAt,
      approvedBy: entity.approvedBy,
      paidAt: entity.paidAt,
      rejectionReason: entity.rejectionReason,
      lineItems: lineItemEntities.map(li => this.mapLineItemToDomain(li)),
      createdBy: entity.createdBy || '',
      updatedBy: entity.updatedBy,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      version: entity.version
    };
  }

  private mapToEntity(domain: Invoice): InvoiceEntity {
    const entity = new InvoiceEntity();
    if (domain.id) entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.vendorId = domain.vendorId;
    entity.contractId = domain.contractId;
    entity.invoiceNumber = domain.invoiceNumber;
    entity.status = domain.status;
    entity.totalAmount = domain.totalAmount;
    entity.currency = domain.currency;
    entity.attachmentUrl = domain.attachmentUrl;
    entity.submittedAt = domain.submittedAt;
    entity.approvedAt = domain.approvedAt;
    entity.approvedBy = domain.approvedBy;
    entity.paidAt = domain.paidAt;
    entity.rejectionReason = domain.rejectionReason;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    return entity;
  }

  private mapLineItemToDomain(entity: InvoiceLineItemEntity): InvoiceLineItem {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      invoiceId: entity.invoiceId,
      description: entity.description,
      quantity: Number(entity.quantity),
      unitPrice: Number(entity.unitPrice),
      amount: Number(entity.amount)
    };
  }

  private mapLineItemToEntity(domain: InvoiceLineItem, invoiceId: string, tenantId: string): InvoiceLineItemEntity {
    const entity = new InvoiceLineItemEntity();
    if (domain.id) entity.id = domain.id;
    entity.tenantId = tenantId;
    entity.invoiceId = invoiceId;
    entity.description = domain.description;
    entity.quantity = domain.quantity;
    entity.unitPrice = domain.unitPrice;
    entity.amount = domain.amount;
    return entity;
  }
}
