import {
  BankAccountDecision,
  ProcurementRepository,
  Vendor,
  VendorBankAccount,
  VendorBankAccountRepository,
  VendorBankAccountStatus,
} from '@aiopsxpert/domain';

export const TENANT_A = 'tenant-a';
export const TENANT_B = 'tenant-b';
export const VENDOR = '5b0f6d0e-3f0c-4a52-9c39-0f3c2a7f2f11';
/** A second vendor of tenant A. */
export const OTHER_VENDOR = '5b0f6d0e-3f0c-4a52-9c39-0f3c2a7f2f22';

/**
 * Test doubles for vendor bank accounts. The `.test.ts` name keeps this file out of the API build,
 * and the test runner collects only `*.spec.ts`.
 */
export const procurementRepo: Pick<ProcurementRepository, 'findVendorById'> = {
  findVendorById: async (tenantId, id) =>
    tenantId === TENANT_A && [VENDOR, OTHER_VENDOR].includes(id.toLowerCase())
      ? ({ id: id.toLowerCase(), tenantId } as Vendor)
      : null,
};

export class InMemoryVendorBankAccountRepository implements VendorBankAccountRepository {
  stored: VendorBankAccount[] = [];

  async findById(tenantId: string, id: string): Promise<VendorBankAccount | null> {
    return this.stored.find((account) => account.tenantId === tenantId && account.id === id) ?? null;
  }

  async findActive(tenantId: string, vendorId: string): Promise<VendorBankAccount | null> {
    return this.findByStatus(tenantId, vendorId, VendorBankAccountStatus.Active);
  }

  async findPending(tenantId: string, vendorId: string): Promise<VendorBankAccount | null> {
    return this.findByStatus(tenantId, vendorId, VendorBankAccountStatus.Pending);
  }

  async addPending(account: VendorBankAccount): Promise<VendorBankAccount> {
    const earlier = await this.findPending(account.tenantId, account.vendorId);
    if (earlier) this.change(earlier, { status: VendorBankAccountStatus.Rejected });
    this.stored = [...this.stored, account];
    return account;
  }

  async confirm(tenantId: string, id: string, decision: BankAccountDecision): Promise<boolean> {
    const account = await this.findById(tenantId, id);
    if (account?.status !== VendorBankAccountStatus.Pending) return false;
    const earlier = await this.findActive(tenantId, account.vendorId);
    if (earlier) this.change(earlier, { status: VendorBankAccountStatus.Replaced });
    this.change(account, { ...decision, status: VendorBankAccountStatus.Active });
    return true;
  }

  async reject(tenantId: string, id: string, decision: BankAccountDecision): Promise<boolean> {
    const account = await this.findById(tenantId, id);
    if (account?.status !== VendorBankAccountStatus.Pending) return false;
    this.change(account, { ...decision, status: VendorBankAccountStatus.Rejected });
    return true;
  }

  async recordProviderAccount(): Promise<void> {
    throw new Error('Not used by the routes for bank details');
  }

  private findByStatus(tenantId: string, vendorId: string, status: VendorBankAccountStatus): VendorBankAccount | null {
    const isMatch = (account: VendorBankAccount) =>
      account.tenantId === tenantId && account.vendorId === vendorId && account.status === status;
    return this.stored.find(isMatch) ?? null;
  }

  private change(account: VendorBankAccount, change: Partial<VendorBankAccount>): void {
    this.stored = this.stored.map((candidate) => (candidate === account ? { ...account, ...change } : candidate));
  }
}
