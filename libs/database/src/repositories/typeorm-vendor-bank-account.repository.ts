import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import {
  BankAccountDecision,
  EntityNotFoundError,
  VendorBankAccount,
  VendorBankAccountRepository,
  VendorBankAccountStatus,
} from '@aiopsxpert/domain';
import { VendorEntity } from '../entities/contract.entity';
import { VendorBankAccountEntity } from '../entities/vendor-bank-account.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

export class TypeOrmVendorBankAccountRepository implements VendorBankAccountRepository {
  constructor(private readonly repository: Repository<VendorBankAccountEntity>) {}

  async findById(tenantId: string, id: string): Promise<VendorBankAccount | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, id, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async findActive(tenantId: string, vendorId: string): Promise<VendorBankAccount | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, vendorId, status: VendorBankAccountStatus.Active, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async findPending(tenantId: string, vendorId: string): Promise<VendorBankAccount | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, vendorId, status: VendorBankAccountStatus.Pending, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async addPending(account: VendorBankAccount): Promise<VendorBankAccount> {
    const { tenantId, vendorId } = account;
    const stored = await this.inTransaction(async (manager) => {
      await this.lockVendor(tenantId, vendorId, manager);
      const accounts = manager.getRepository(VendorBankAccountEntity);
      // No decision is stored: nobody refused the earlier account.
      await accounts.update(
        { tenantId, vendorId, status: VendorBankAccountStatus.Pending },
        { status: VendorBankAccountStatus.Rejected, updatedBy: account.enteredBy },
      );
      return this.insertPending(account, accounts);
    });
    return this.mapToDomain(stored);
  }

  async confirm(tenantId: string, id: string, decision: BankAccountDecision): Promise<boolean> {
    return this.inTransaction(async (manager) => {
      const pending = await this.lockPending(tenantId, id, manager);
      if (!pending) return false;

      const accounts = manager.getRepository(VendorBankAccountEntity);
      await accounts.update(
        { tenantId, vendorId: pending.vendorId, status: VendorBankAccountStatus.Active },
        { status: VendorBankAccountStatus.Replaced, updatedBy: decision.decidedBy },
      );
      await accounts.update({ tenantId, id }, { ...decisionColumns(decision), status: VendorBankAccountStatus.Active });
      return true;
    });
  }

  async reject(tenantId: string, id: string, decision: BankAccountDecision): Promise<boolean> {
    return this.inTransaction(async (manager) => {
      const pending = await this.lockPending(tenantId, id, manager);
      if (!pending) return false;

      await manager
        .getRepository(VendorBankAccountEntity)
        .update({ tenantId, id }, { ...decisionColumns(decision), status: VendorBankAccountStatus.Rejected });
      return true;
    });
  }

  async recordProviderAccount(
    tenantId: string,
    id: string,
    {
      providerPayoutAccountId,
      providerFundAccountId,
    }: Required<Pick<VendorBankAccount, 'providerPayoutAccountId' | 'providerFundAccountId'>>,
  ): Promise<void> {
    const result = await inUnitOfWork(this.repository, (repository) =>
      repository.update({ tenantId, id, isDeleted: false }, { providerPayoutAccountId, providerFundAccountId }),
    );
    if (result.affected !== 1) throw new EntityNotFoundError('VendorBankAccount', id);
  }

  private async insertPending(
    account: VendorBankAccount,
    accounts: Repository<VendorBankAccountEntity>,
  ): Promise<VendorBankAccountEntity> {
    const entity = this.mapToPendingEntity(account);
    try {
      // Not `save`, which would overwrite a stored account with this id.
      await accounts.insert(entity);
    } catch (error) {
      if (!(error instanceof QueryFailedError)) throw error;
      // QueryFailedError carries the query parameters, and so the encrypted account number. Keep only its message.
      throw new Error(`Vendor bank account ${account.id} was not stored: ${error.message}`);
    }
    return entity;
  }

  /** Inside a unit of work this is a savepoint in its transaction. */
  private inTransaction<Result>(change: (manager: EntityManager) => Promise<Result>): Promise<Result> {
    return inUnitOfWork(this.repository, (repository) => repository.manager.transaction(change));
  }

  /**
   * Changes to the accounts of one vendor run one after another, because each first locks the vendor's row.
   * The tenant is checked here too: the foreign key accepts a vendor of any tenant.
   * The accounts of a deleted vendor stay as they are.
   */
  private async lockVendor(tenantId: string, vendorId: string, manager: EntityManager): Promise<void> {
    const vendor = await manager.getRepository(VendorEntity).findOne({
      where: { tenantId, id: vendorId, isDeleted: false },
      lock: { mode: 'pessimistic_write' },
    });
    if (!vendor) throw new EntityNotFoundError('Vendor', vendorId);
  }

  /** The account with its vendor locked, or null when it is no longer pending. */
  private async lockPending(tenantId: string, id: string, manager: EntityManager): Promise<VendorBankAccountEntity | null> {
    const accounts = manager.getRepository(VendorBankAccountEntity);
    const account = await accounts.findOne({ where: { tenantId, id, isDeleted: false } });
    if (!account) return null;

    await this.lockVendor(tenantId, account.vendorId, manager);
    // Read again: another decision may have been stored while this one waited for the lock.
    return accounts.findOne({ where: { tenantId, id, status: VendorBankAccountStatus.Pending, isDeleted: false } });
  }

  private mapToDomain(entity: VendorBankAccountEntity): VendorBankAccount {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      vendorId: entity.vendorId,
      holderName: entity.holderName,
      ifsc: entity.ifsc,
      accountNumber: { ciphertext: entity.accountNumber, wrappedKey: entity.accountNumberWrappedKey },
      accountLastFour: entity.accountLastFour,
      status: entity.status,
      enteredBy: entity.enteredBy,
      decidedBy: entity.decidedBy ?? undefined,
      decidedAt: entity.decidedAt ?? undefined,
      providerPayoutAccountId: entity.providerPayoutAccountId ?? undefined,
      providerFundAccountId: entity.providerFundAccountId ?? undefined,
    };
  }

  /** A new account has no decision and no provider account yet. */
  private mapToPendingEntity(domain: VendorBankAccount): VendorBankAccountEntity {
    const entity = new VendorBankAccountEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.vendorId = domain.vendorId;
    entity.holderName = domain.holderName;
    entity.ifsc = domain.ifsc;
    entity.accountNumber = domain.accountNumber.ciphertext;
    entity.accountNumberWrappedKey = domain.accountNumber.wrappedKey;
    entity.accountLastFour = domain.accountLastFour;
    entity.status = VendorBankAccountStatus.Pending;
    entity.enteredBy = domain.enteredBy;
    return entity;
  }
}

function decisionColumns({ decidedBy, decidedAt }: BankAccountDecision) {
  return { decidedBy, decidedAt, updatedBy: decidedBy };
}
