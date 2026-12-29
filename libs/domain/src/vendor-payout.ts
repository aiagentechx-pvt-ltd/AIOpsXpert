import { ValidationError } from './errors';
import { TenantScoped } from './interfaces';

/** Each value has a data key of its own. The wrapped key is stored next to it, so the value can be read after a restart. */
export interface EncryptedValue {
  ciphertext: Buffer;
  wrappedKey: Buffer;
}

/** The payout provider account that a tenant connects to pay its vendors. */
export interface PayoutAccount extends TenantScoped {
  id: string;
  keyId: string;
  /** Erased when the account is removed. */
  keySecret?: EncryptedValue;
  /** Kept when the account is removed, because a processed payout can still be reversed later. */
  webhookSecret: EncryptedValue;
  accountNumber: EncryptedValue;
  accountLastFour: string;
  isActive: boolean;
  testedAt?: Date;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export enum VendorBankAccountStatus {
  /** Entered by one admin and waiting for a second one. Never paid to. */
  Pending = 'pending',
  Active = 'active',
  /** Refused by an admin, or superseded by a newer pending account. */
  Rejected = 'rejected',
  /** Was active until newer details were confirmed. */
  Replaced = 'replaced',
}

export interface VendorBankAccount extends TenantScoped {
  id: string;
  vendorId: string;
  holderName: string;
  ifsc: string;
  accountNumber: EncryptedValue;
  accountLastFour: string;
  status: VendorBankAccountStatus;
  enteredBy: string;
  decidedBy?: string;
  decidedAt?: Date;
  /** Id of our `PayoutAccount` in which `providerFundAccountId` was created. Another account needs its own. */
  providerPayoutAccountId?: string;
  providerFundAccountId?: string;
}

/** Bank details need two people: the one who entered them can never confirm them. */
export function canConfirmBankAccount(account: Pick<VendorBankAccount, 'status' | 'enteredBy'>, userId?: string): boolean {
  return account.status === VendorBankAccountStatus.Pending && !!userId && userId !== account.enteredBy;
}

export enum VendorPayoutStatus {
  /** Stored here. The provider has not confirmed that it knows the payout. */
  Requested = 'requested',
  Processing = 'processing',
  Processed = 'processed',
  Failed = 'failed',
  Rejected = 'rejected',
  /** The money came back after the payout had left. */
  Reversed = 'reversed',
}

/**
 * Statuses of a payout whose money may still leave. The entity and the migration of `vendor_payout` repeat them in the
 * index that stops a second open payout.
 */
export const OPEN_PAYOUT_STATUSES: readonly VendorPayoutStatus[] = [VendorPayoutStatus.Requested, VendorPayoutStatus.Processing];

export interface VendorPayout extends TenantScoped {
  id: string;
  invoiceId: string;
  vendorId: string;
  vendorBankAccountId: string;
  payoutAccountId: string;
  /** A whole number of paise. */
  amountPaise: number;
  currency: string;
  status: VendorPayoutStatus;
  providerPayoutId?: string;
  /** Holds for a failed, rejected or reversed payout. It can be left over from before on a processed one. */
  failureReason?: string;
  releasedBy: string;
  releasedAt: Date;
  processedAt?: Date;
}

/** What each status word of the provider means here. */
const STATUS_BY_PROVIDER_WORD: ReadonlyMap<string, VendorPayoutStatus> = new Map([
  ['queued', VendorPayoutStatus.Processing],
  ['pending', VendorPayoutStatus.Processing],
  ['scheduled', VendorPayoutStatus.Processing],
  ['processing', VendorPayoutStatus.Processing],
  ['processed', VendorPayoutStatus.Processed],
  ['failed', VendorPayoutStatus.Failed],
  ['rejected', VendorPayoutStatus.Rejected],
  ['cancelled', VendorPayoutStatus.Rejected],
  ['reversed', VendorPayoutStatus.Reversed],
]);

/**
 * The status a payout gets when the provider reports `reported`, in the provider's own word.
 * `null` means that the payout stays as it is: the report is repeated, late or not known here.
 * So decide what to do with the invoice from the stored status, never from the reported word.
 */
export function nextPayoutStatus(current: VendorPayoutStatus, reported: string): VendorPayoutStatus | null {
  const next = STATUS_BY_PROVIDER_WORD.get(reported);
  if (!next) return null;
  return mayChange(current, next) ? next : null;
}

/** Reports can arrive late, twice or in the wrong order, so one about an earlier step never undoes a later one. */
function mayChange(current: VendorPayoutStatus, next: VendorPayoutStatus): boolean {
  switch (next) {
    case VendorPayoutStatus.Processing:
      return current === VendorPayoutStatus.Requested;
    case VendorPayoutStatus.Failed:
    case VendorPayoutStatus.Rejected:
      return current === VendorPayoutStatus.Requested || current === VendorPayoutStatus.Processing;
    // Money that has left counts, also when an earlier report said that the payout had failed.
    case VendorPayoutStatus.Processed:
      return current !== VendorPayoutStatus.Processed && current !== VendorPayoutStatus.Reversed;
    case VendorPayoutStatus.Reversed:
      return current !== VendorPayoutStatus.Reversed;
    case VendorPayoutStatus.Requested:
      return false;
  }
}

const PAISE_PER_RUPEE = 100;

/** Rupees to whole paise. The provider pays no less than one rupee. */
export function toPaise(amountRupees: number): number {
  // 4.35 * 100 is 434.99999999999994, so round first and then check that nothing was lost.
  const paise = Math.round(amountRupees * PAISE_PER_RUPEE);
  if (!Number.isSafeInteger(paise) || paise / PAISE_PER_RUPEE !== amountRupees) {
    throw new ValidationError(`Amount ${amountRupees} must be in rupees with at most two decimals`);
  }
  if (paise < PAISE_PER_RUPEE) {
    throw new ValidationError(`Amount ${amountRupees} must be at least one rupee`);
  }
  return paise;
}
