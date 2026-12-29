import { EntityManager, In, Repository } from 'typeorm';
import {
  EntityNotFoundError,
  InvoiceStatus,
  OPEN_PAYOUT_STATUSES,
  PayoutConflictError,
  PayoutStatusChange,
  VendorBankAccountStatus,
  VendorPayout,
  VendorPayoutRepository,
  VendorPayoutStatus,
} from '@aiopsxpert/domain';
import { InvoiceEntity } from '../entities/invoice.entity';
import { TenantPayoutAccountEntity } from '../entities/tenant-payout-account.entity';
import { VendorBankAccountEntity } from '../entities/vendor-bank-account.entity';
import { VendorPayoutEntity } from '../entities/vendor-payout.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

/** An invoice with a payout in one of these is paid, or may still be. */
const PAYING_STATUSES = [...OPEN_PAYOUT_STATUSES, VendorPayoutStatus.Processed];

export class TypeOrmVendorPayoutRepository implements VendorPayoutRepository {
  constructor(private readonly repository: Repository<VendorPayoutEntity>) {}

  /**
   * Inside a unit of work the invoice stays locked until the work ends. Do not change it there through
   * `TypeOrmInvoiceRepository`: that uses another connection, which would wait for this lock forever.
   */
  async create(payout: VendorPayout): Promise<VendorPayout> {
    // Inside a unit of work this is a savepoint in its transaction.
    const stored = await inUnitOfWork(this.repository, (repository) =>
      repository.manager.transaction(async (manager) => {
        await this.lockActiveAccounts(payout, manager);
        await this.lockApprovedInvoice(payout, manager);
        await this.assertInvoiceUnpaid(payout, manager);
        const entity = this.mapToEntity(payout);
        // Not `save`, which would overwrite a stored payout with this id.
        await manager.getRepository(VendorPayoutEntity).insert(entity);
        return entity;
      }),
    );
    return this.mapToDomain(stored);
  }

  async findById(tenantId: string, id: string): Promise<VendorPayout | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, id, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async listByInvoice(tenantId: string, invoiceId: string): Promise<VendorPayout[]> {
    const entities = await inUnitOfWork(this.repository, (repository) =>
      repository.find({ where: { tenantId, invoiceId, isDeleted: false }, order: { releasedAt: 'DESC' } }),
    );
    return entities.map((entity) => this.mapToDomain(entity));
  }

  async changeStatus(tenantId: string, id: string, change: PayoutStatusChange): Promise<boolean> {
    const { from, to, providerPayoutId, failureReason, processedAt } = change;
    const result = await inUnitOfWork(this.repository, (repository) =>
      // TypeORM leaves a column alone when it is given undefined.
      repository.update(
        { tenantId, id, status: from, isDeleted: false },
        { status: to, providerPayoutId, failureReason, processedAt },
      ),
    );
    return result.affected === 1;
  }

  /** Holds both accounts as they are until the payout is stored. Releases of other invoices can hold them too. */
  private async lockActiveAccounts(payout: VendorPayout, manager: EntityManager): Promise<void> {
    const { tenantId, vendorId, payoutAccountId, vendorBankAccountId } = payout;
    const payoutAccount = await manager.getRepository(TenantPayoutAccountEntity).findOne({
      where: { tenantId, id: payoutAccountId, isActive: true, isDeleted: false },
      lock: { mode: 'pessimistic_read' },
    });
    if (!payoutAccount) throw new PayoutConflictError(`Payout account ${payoutAccountId} is no longer active`);

    const bankAccount = await manager.getRepository(VendorBankAccountEntity).findOne({
      where: { tenantId, id: vendorBankAccountId, vendorId, status: VendorBankAccountStatus.Active, isDeleted: false },
      lock: { mode: 'pessimistic_read' },
    });
    if (!bankAccount) throw new PayoutConflictError(`Vendor bank account ${vendorBankAccountId} is no longer active`);
  }

  /** Releases of one invoice run one after another, because each first locks the invoice. */
  private async lockApprovedInvoice({ tenantId, invoiceId, vendorId }: VendorPayout, manager: EntityManager): Promise<void> {
    const invoice = await manager.getRepository(InvoiceEntity).findOne({
      where: { tenantId, id: invoiceId, vendorId, isDeleted: false },
      lock: { mode: 'pessimistic_write' },
    });
    if (!invoice) throw new EntityNotFoundError('Invoice', invoiceId);
    if (invoice.status !== InvoiceStatus.Approved) {
      throw new PayoutConflictError(`Invoice ${invoiceId} is ${invoice.status}, not approved`);
    }
  }

  private async assertInvoiceUnpaid({ tenantId, invoiceId }: VendorPayout, manager: EntityManager): Promise<void> {
    const earlier = await manager.getRepository(VendorPayoutEntity).findOneBy({
      tenantId,
      invoiceId,
      status: In(PAYING_STATUSES),
      isDeleted: false,
    });
    if (earlier) {
      throw new PayoutConflictError(`Invoice ${invoiceId} already has payout ${earlier.id}, which is ${earlier.status}`);
    }
  }

  private mapToDomain(entity: VendorPayoutEntity): VendorPayout {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      invoiceId: entity.invoiceId,
      vendorId: entity.vendorId,
      vendorBankAccountId: entity.vendorBankAccountId,
      payoutAccountId: entity.payoutAccountId,
      amountPaise: Number(entity.amountPaise),
      currency: entity.currency,
      status: entity.status,
      providerPayoutId: entity.providerPayoutId ?? undefined,
      failureReason: entity.failureReason ?? undefined,
      releasedBy: entity.releasedBy,
      releasedAt: entity.releasedAt,
      processedAt: entity.processedAt ?? undefined,
    };
  }

  private mapToEntity(domain: VendorPayout): VendorPayoutEntity {
    const entity = new VendorPayoutEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.invoiceId = domain.invoiceId;
    entity.vendorId = domain.vendorId;
    entity.vendorBankAccountId = domain.vendorBankAccountId;
    entity.payoutAccountId = domain.payoutAccountId;
    entity.amountPaise = String(domain.amountPaise);
    entity.currency = domain.currency;
    entity.status = domain.status;
    entity.providerPayoutId = domain.providerPayoutId ?? null;
    entity.failureReason = domain.failureReason ?? null;
    entity.releasedBy = domain.releasedBy;
    entity.releasedAt = domain.releasedAt;
    entity.processedAt = domain.processedAt ?? null;
    return entity;
  }
}
