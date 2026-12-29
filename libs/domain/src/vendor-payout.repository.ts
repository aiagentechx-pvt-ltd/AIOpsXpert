import { PayoutAccount, VendorBankAccount, VendorPayout, VendorPayoutStatus } from './vendor-payout';

export interface PayoutAccountRepository {
  findActive(tenantId: string): Promise<PayoutAccount | null>;
  /**
   * The only method without a tenant id: the caller is known only by its signature, which it checks
   * with this account's webhook secret. Also returns an account that was removed.
   */
  findForWebhook(id: string): Promise<PayoutAccount | null>;
  /**
   * Stores the tenant's active account. An earlier one becomes inactive and loses its key secret, in the
   * same transaction. Throws `PayoutConflictError` while the earlier one has an open payout.
   */
  connect(account: PayoutAccount): Promise<PayoutAccount>;
  recordTest(tenantId: string, id: string, testedAt: Date): Promise<void>;
  /**
   * Makes the account inactive and erases its key secret. The webhook secret stays.
   * Throws `PayoutConflictError` while the account has an open payout.
   */
  deactivate(tenantId: string, id: string): Promise<void>;
}

export interface BankAccountDecision {
  decidedBy: string;
  decidedAt: Date;
}

export interface VendorBankAccountRepository {
  findById(tenantId: string, id: string): Promise<VendorBankAccount | null>;
  findActive(tenantId: string, vendorId: string): Promise<VendorBankAccount | null>;
  findPending(tenantId: string, vendorId: string): Promise<VendorBankAccount | null>;
  /** Stores a pending account. An earlier pending one becomes `rejected`; the active one stays in use. */
  addPending(account: VendorBankAccount): Promise<VendorBankAccount>;
  /**
   * Makes a pending account the active one. The earlier active one becomes `replaced` in the same
   * transaction. Answers `false` when the account is no longer pending.
   */
  confirm(tenantId: string, id: string, decision: BankAccountDecision): Promise<boolean>;
  /** Answers `false` when the account is no longer pending. */
  reject(tenantId: string, id: string, decision: BankAccountDecision): Promise<boolean>;
  /** Keeps the provider's id of this bank account, and the payout account it belongs to. */
  recordProviderAccount(
    tenantId: string,
    id: string,
    providerAccount: Required<Pick<VendorBankAccount, 'providerPayoutAccountId' | 'providerFundAccountId'>>,
  ): Promise<void>;
}

/** A field that is left out keeps its stored value. */
export interface PayoutStatusChange extends Pick<VendorPayout, 'providerPayoutId' | 'failureReason' | 'processedAt'> {
  from: VendorPayoutStatus;
  to: VendorPayoutStatus;
}

export interface VendorPayoutRepository {
  /**
   * Throws `PayoutConflictError`, and stores nothing, when the invoice is no longer approved or already
   * has an open or a processed payout, or when the payout account or the bank account is no longer active.
   * Does not compare the amount and the currency with the invoice.
   */
  create(payout: VendorPayout): Promise<VendorPayout>;
  findById(tenantId: string, id: string): Promise<VendorPayout | null>;
  /** Newest first. */
  listByInvoice(tenantId: string, invoiceId: string): Promise<VendorPayout[]>;
  /** Answers `false`, and changes nothing, when the stored status is no longer `from`. */
  changeStatus(tenantId: string, id: string, change: PayoutStatusChange): Promise<boolean>;
}
