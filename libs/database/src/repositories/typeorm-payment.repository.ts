import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment, PaymentRepository, PaymentStatus } from '@aiopsxpert/domain';
import { PaymentEntity } from '../entities/payment.entity';

@Injectable()
export class TypeOrmPaymentRepository implements PaymentRepository {
  constructor(
    @InjectRepository(PaymentEntity)
    private readonly repository: Repository<PaymentEntity>
  ) {}

  private toDomain(entity: PaymentEntity): Payment {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      invoiceId: entity.invoiceId,
      amount: Number(entity.amount),
      currency: entity.currency,
      status: entity.status,
      paymentMethod: entity.paymentMethod,
      referenceNumber: entity.referenceNumber,
      gatewayResponse: entity.gatewayResponse,
      processedAt: entity.processedAt,
      processedBy: entity.processedBy,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt
    };
  }

  async findById(tenantId: string, id: string): Promise<Payment | null> {
    const entity = await this.repository.findOne({
      where: { id, tenantId }
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByTenant(tenantId: string, options?: { limit?: number; offset?: number }): Promise<Payment[]> {
    const entities = await this.repository.find({
      where: { tenantId },
      take: options?.limit || 50,
      skip: options?.offset || 0,
      order: { createdAt: 'DESC' }
    });
    return entities.map(this.toDomain);
  }

  async findByReference(referenceNumber: string): Promise<Payment | null> {
    const entity = await this.repository.findOne({
      where: { referenceNumber }
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByInvoice(tenantId: string, invoiceId: string): Promise<Payment[]> {
    const entities = await this.repository.find({
      where: { tenantId, invoiceId },
      order: { createdAt: 'DESC' }
    });
    return entities.map(this.toDomain);
  }

  async create(payment: Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Payment> {
    const entity = this.repository.create({
      tenantId: payment.tenantId,
      invoiceId: payment.invoiceId,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      gatewayResponse: payment.gatewayResponse,
      processedAt: payment.processedAt,
      processedBy: payment.processedBy
    });
    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  async updateStatus(
    tenantId: string,
    id: string,
    status: PaymentStatus,
    processedAt?: Date,
    gatewayResponse?: any
  ): Promise<Payment> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    if (!entity) {
      throw new Error(`Payment with ID ${id} not found`);
    }

    entity.status = status;
    if (processedAt) entity.processedAt = processedAt;
    if (gatewayResponse) entity.gatewayResponse = gatewayResponse;

    const updated = await this.repository.save(entity);
    return this.toDomain(updated);
  }
}
