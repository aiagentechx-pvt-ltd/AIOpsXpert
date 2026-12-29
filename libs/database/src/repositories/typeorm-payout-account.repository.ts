import { EntityManager, In, QueryFailedError, Repository } from 'typeorm';
import {
  EntityNotFoundError,
  OPEN_PAYOUT_STATUSES,
  PayoutAccount,
  PayoutAccountRepository,
  PayoutConflictError,
} from '@aiopsxpert/domain';
import { TenantPayoutAccountEntity } from '../entities/tenant-payout-account.entity';
import { VendorPayoutEntity } from '../entities/vendor-payout.entity';
import { inUnitOfWork } from '../typeorm-unit-of-work';

/** Unique index on tenant_id for the active account, created by the AddPayoutAndVendorBankAccounts migration. */
const ONE_ACTIVE_ACCOUNT_INDEX = 'uq_tenant_payout_account_active';
/** What a removed account loses. The webhook secret stays: a processed payout can still be reversed later. */
const REMOVED_ACCOUNT_COLUMNS = { isActive: false, keySecret: null, keySecretWrappedKey: null };

export class TypeOrmPayoutAccountRepository implements PayoutAccountRepository {
  constructor(private readonly repository: Repository<TenantPayoutAccountEntity>) {}

  async findActive(tenantId: string): Promise<PayoutAccount | null> {
    const entity = await inUnitOfWork(this.repository, (repository) =>
      repository.findOne({ where: { tenantId, isActive: true, isDeleted: false } }),
    );
    return entity ? this.mapToDomain(entity) : null;
  }

  async findForWebhook(id: string): Promise<PayoutAccount | null> {
    const entity = await inUnitOfWork(this.repository, (repository) => repository.findOne({ where: { id, isDeleted: false } }));
    return entity ? this.mapToDomain(entity) : null;
  }

  async connect(account: PayoutAccount): Promise<PayoutAccount> {
    const stored = await inUnitOfWork(this.repository, (repository) => this.replaceActive(account, repository));
    return this.mapToDomain(stored);
  }

  async recordTest(tenantId: string, id: string, testedAt: Date): Promise<void> {
    const result = await inUnitOfWork(this.repository, (repository) =>
      repository.update({ tenantId, id, isDeleted: false }, { testedAt }),
    );
    if (result.affected !== 1) throw new EntityNotFoundError('PayoutAccount', id);
  }

  async deactivate(tenantId: string, id: string): Promise<void> {
    await inUnitOfWork(this.repository, (repository) =>
      repository.manager.transaction(async (manager) => {
        const account = await manager.getRepository(TenantPayoutAccountEntity).findOne({
          where: { tenantId, id, isDeleted: false },
          lock: { mode: 'pessimistic_write' },
        });
        if (!account) throw new EntityNotFoundError('PayoutAccount', id);
        await this.removeLocked(account, manager);
      }),
    );
  }

  /**
   * Replaces only the account it has locked. An account that another caller connected in the meantime is not found
   * by the lock, and the unique index then refuses this one.
   */
  private async replaceActive(
    account: PayoutAccount,
    repository: Repository<TenantPayoutAccountEntity>,
  ): Promise<TenantPayoutAccountEntity> {
    try {
      // Inside a unit of work this is a savepoint in its transaction.
      return await repository.manager.transaction(async (manager) => {
        const accounts = manager.getRepository(TenantPayoutAccountEntity);
        const earlier = await accounts.findOne({
          where: { tenantId: account.tenantId, isActive: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (earlier) await this.removeLocked(earlier, manager, account.createdBy);
        const entity = this.mapToNewEntity(account);
        // Not `save`, which would overwrite a stored account with this id. Fills in the times.
        await accounts.insert(entity);
        return entity;
      });
    } catch (error) {
      if (!(error instanceof QueryFailedError)) throw error;
      if (isAnotherAccountActive(error)) {
        throw new PayoutConflictError(`Payout account ${account.id} was not stored: another one was connected at the same time`);
      }
      // QueryFailedError carries the query parameters, and so the encrypted secrets. Keep only its message.
      throw new Error(`Payout account ${account.id} was not stored: ${error.message}`);
    }
  }

  /**
   * `account` must be locked: a release holds the account until its payout is stored, so the payouts read here
   * are all there are.
   */
  private async removeLocked(account: TenantPayoutAccountEntity, manager: EntityManager, updatedBy?: string): Promise<void> {
    const { tenantId, id } = account;
    const openPayout = await manager
      .getRepository(VendorPayoutEntity)
      .findOneBy({ tenantId, payoutAccountId: id, status: In(OPEN_PAYOUT_STATUSES), isDeleted: false });
    if (openPayout) throw new PayoutConflictError(`Payout account ${id} still has the open payout ${openPayout.id}`);

    // TypeORM leaves a column alone when it is given undefined.
    await manager.getRepository(TenantPayoutAccountEntity).update({ tenantId, id }, { ...REMOVED_ACCOUNT_COLUMNS, updatedBy });
  }

  private mapToDomain(entity: TenantPayoutAccountEntity): PayoutAccount {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      keyId: entity.keyId,
      keySecret:
        entity.keySecret && entity.keySecretWrappedKey
          ? { ciphertext: entity.keySecret, wrappedKey: entity.keySecretWrappedKey }
          : undefined,
      webhookSecret: { ciphertext: entity.webhookSecret, wrappedKey: entity.webhookSecretWrappedKey },
      accountNumber: { ciphertext: entity.accountNumber, wrappedKey: entity.accountNumberWrappedKey },
      accountLastFour: entity.accountLastFour,
      isActive: entity.isActive,
      testedAt: entity.testedAt ?? undefined,
      createdBy: entity.createdBy ?? '',
      updatedBy: entity.updatedBy ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  /** A connected account is always active. The database sets the times. */
  private mapToNewEntity(domain: PayoutAccount): TenantPayoutAccountEntity {
    const entity = new TenantPayoutAccountEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.keyId = domain.keyId;
    entity.keySecret = domain.keySecret?.ciphertext ?? null;
    entity.keySecretWrappedKey = domain.keySecret?.wrappedKey ?? null;
    entity.webhookSecret = domain.webhookSecret.ciphertext;
    entity.webhookSecretWrappedKey = domain.webhookSecret.wrappedKey;
    entity.accountNumber = domain.accountNumber.ciphertext;
    entity.accountNumberWrappedKey = domain.accountNumber.wrappedKey;
    entity.accountLastFour = domain.accountLastFour;
    entity.isActive = true;
    entity.testedAt = domain.testedAt ?? null;
    entity.createdBy = domain.createdBy;
    return entity;
  }
}

function isAnotherAccountActive(error: QueryFailedError): boolean {
  return 'constraint' in error.driverError && error.driverError.constraint === ONE_ACTIVE_ACCOUNT_INDEX;
}
