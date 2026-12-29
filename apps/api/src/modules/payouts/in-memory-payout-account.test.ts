import { EntityNotFoundError, PayoutAccount, PayoutAccountRepository, PayoutConflictError, UnitOfWork } from '@aiopsxpert/domain';
import { InMemoryAuditLogRepository } from '../audit/in-memory-audit.test';

/**
 * Test doubles for the payout account. The `.test.ts` name keeps this file out of the API build,
 * and the test runner collects only `*.spec.ts`.
 */
export class InMemoryPayoutAccountRepository implements PayoutAccountRepository {
  stored: PayoutAccount[] = [];
  /** While true, the active account can neither be removed nor replaced, as the database repository rules. */
  hasOpenPayout = false;

  async findActive(tenantId: string): Promise<PayoutAccount | null> {
    return this.stored.find((account) => account.tenantId === tenantId && account.isActive) ?? null;
  }

  async findForWebhook(id: string): Promise<PayoutAccount | null> {
    return this.stored.find((account) => account.id === id) ?? null;
  }

  async connect(account: PayoutAccount): Promise<PayoutAccount> {
    const earlier = await this.findActive(account.tenantId);
    if (earlier) await this.deactivate(earlier.tenantId, earlier.id);
    this.stored = [...this.stored, account];
    return account;
  }

  async recordTest(tenantId: string, id: string, testedAt: Date): Promise<void> {
    this.change(tenantId, id, { testedAt });
  }

  async deactivate(tenantId: string, id: string): Promise<void> {
    if (this.hasOpenPayout) throw new PayoutConflictError(`Payout account ${id} still has the open payout payout-1`);
    this.change(tenantId, id, { isActive: false, keySecret: undefined });
  }

  private change(tenantId: string, id: string, change: Partial<PayoutAccount>): void {
    const account = this.stored.find((candidate) => candidate.tenantId === tenantId && candidate.id === id);
    if (!account) throw new EntityNotFoundError('PayoutAccount', id);
    this.stored = this.stored.map((candidate) => (candidate === account ? { ...account, ...change } : candidate));
  }
}

/** Puts the stored accounts and the audit rows back when the work fails, as a rolled back transaction does. */
export class InMemoryUnitOfWork<Account> implements UnitOfWork {
  constructor(
    private readonly accountRepo: { stored: Account[] },
    private readonly auditLogRepo: InMemoryAuditLogRepository,
  ) {}

  async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    const accountsBefore = this.accountRepo.stored;
    const auditRowCountBefore = this.auditLogRepo.saved.length;
    try {
      return await work();
    } catch (error) {
      this.accountRepo.stored = accountsBefore;
      this.auditLogRepo.saved.splice(auditRowCountBefore);
      throw error;
    }
  }
}
