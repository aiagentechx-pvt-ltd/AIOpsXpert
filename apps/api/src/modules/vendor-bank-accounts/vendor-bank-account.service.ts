import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { KmsClient } from '@aiopsxpert/ai';
import { EnterVendorBankAccountRequest, VendorBankAccountResponse, VendorBankAccountsResponse } from '@aiopsxpert/api-contracts';
import {
  EntityNotFoundError,
  JsonObject,
  PayoutConflictError,
  PROCUREMENT_REPOSITORY,
  ProcurementRepository,
  TenantContext,
  UNIT_OF_WORK,
  UnauthorizedError,
  UnitOfWork,
  ValidationError,
  VENDOR_BANK_ACCOUNT_REPOSITORY,
  VendorBankAccount,
  VendorBankAccountRepository,
  VendorBankAccountStatus,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';
import { KMS_CLIENT } from '../ai/ai.tokens';
import { AppAuditService } from '../audit/app-audit.service';
import { encryptValue } from '../payouts/value-encryption';

const AUDIT_ENTITY_TYPE = 'VENDOR_BANK_ACCOUNT';

interface Confirmation {
  vendorId: string;
  id: string;
  accountLastFour: string;
}

interface AccountChange {
  action: 'ENTER' | 'CONFIRM' | 'REJECT';
  byUserId: string;
  account: VendorBankAccount;
  /** The account that this change takes out of use. */
  earlier?: VendorBankAccount | null;
}

/**
 * Bank details of a vendor take effect only after a second admin has confirmed them.
 * The tenant and the user come from the token. The account number is stored encrypted and never read back here:
 * answers and audit entries hold at most its last four digits, and those only once the account is confirmed.
 */
@Injectable()
export class VendorBankAccountService {
  constructor(
    @Inject(VENDOR_BANK_ACCOUNT_REPOSITORY)
    private readonly accountRepo: VendorBankAccountRepository,
    @Inject(PROCUREMENT_REPOSITORY)
    private readonly procurementRepo: ProcurementRepository,
    @Inject(KMS_CLIENT)
    private readonly kms: KmsClient,
    private readonly auditService: AppAuditService,
    private readonly tenantContext: TenantContext,
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async find(vendorId: string): Promise<VendorBankAccountsResponse> {
    const { tenantId } = this.tenantContext;
    await this.requireVendor(vendorId);
    const active = await this.accountRepo.findActive(tenantId, vendorId);
    const pending = await this.accountRepo.findPending(tenantId, vendorId);
    return { active: active && this.toResponse(active), pending: pending && this.toResponse(pending) };
  }

  /** Stores a pending account. An earlier pending one is rejected; the active one stays in use. */
  async enter(vendorId: string, request: EnterVendorBankAccountRequest): Promise<VendorBankAccountResponse> {
    const byUserId = this.signedInUserId();
    await this.requireVendor(vendorId);
    if (request.accountNumber !== request.accountNumberAgain) throw new ValidationError('The two account numbers differ');

    const account = await this.toPendingAccount(vendorId, request, byUserId);
    const stored = await this.unitOfWork.runInTransaction(async () => {
      const earlier = await this.accountRepo.findPending(account.tenantId, vendorId);
      const added = await this.accountRepo.addPending(account);
      await this.audit({ action: 'ENTER', byUserId, account: added, earlier });
      return added;
    });
    return this.toResponse(stored);
  }

  /** Makes a pending account the active one. The earlier active one is replaced. */
  async confirm({ vendorId, id, accountLastFour }: Confirmation): Promise<VendorBankAccountResponse> {
    const byUserId = this.signedInUserId();
    const account = await this.requirePendingAccount(vendorId, id);
    if (account.enteredBy === byUserId) {
      throw new ForbiddenException('Another admin must confirm these bank details: you entered them');
    }
    if (account.accountLastFour !== accountLastFour) {
      throw new ValidationError('These are not the last four digits of the account number that was entered');
    }

    const decision = { decidedBy: byUserId, decidedAt: new Date() };
    const confirmed = { ...account, ...decision, status: VendorBankAccountStatus.Active };
    await this.unitOfWork.runInTransaction(async () => {
      const earlier = await this.accountRepo.findActive(account.tenantId, vendorId);
      const isConfirmed = await this.accountRepo.confirm(account.tenantId, id, decision);
      if (!isConfirmed) throw noLongerPending(id);
      await this.audit({ action: 'CONFIRM', byUserId, account: confirmed, earlier });
    });
    return this.toResponse(confirmed);
  }

  /** Any admin may reject a pending account, also the one who entered it. */
  async reject(vendorId: string, id: string): Promise<VendorBankAccountResponse> {
    const byUserId = this.signedInUserId();
    const account = await this.requirePendingAccount(vendorId, id);

    const decision = { decidedBy: byUserId, decidedAt: new Date() };
    await this.unitOfWork.runInTransaction(async () => {
      const isRejected = await this.accountRepo.reject(account.tenantId, id, decision);
      if (!isRejected) throw noLongerPending(id);
      await this.audit({ action: 'REJECT', byUserId, account });
    });
    return this.toResponse({ ...account, ...decision, status: VendorBankAccountStatus.Rejected });
  }

  private async requireVendor(vendorId: string): Promise<void> {
    const vendor = hasUuidForm(vendorId)
      ? await this.procurementRepo.findVendorById(this.tenantContext.tenantId, vendorId)
      : null;
    if (!vendor) throw new EntityNotFoundError('Vendor', vendorId);
  }

  private async requirePendingAccount(vendorId: string, id: string): Promise<VendorBankAccount> {
    await this.requireVendor(vendorId);
    const account = hasUuidForm(id) ? await this.accountRepo.findById(this.tenantContext.tenantId, id) : null;
    if (account?.vendorId !== vendorId) throw new EntityNotFoundError('Vendor bank account', id);
    if (account.status !== VendorBankAccountStatus.Pending) throw noLongerPending(id);
    return account;
  }

  private async toPendingAccount(
    vendorId: string,
    { holderName, ifsc, accountNumber }: EnterVendorBankAccountRequest,
    enteredBy: string,
  ): Promise<VendorBankAccount> {
    return {
      id: createId(),
      tenantId: this.tenantContext.tenantId,
      vendorId,
      holderName: holderName.replaceAll("'", '’'),
      ifsc: ifsc.toUpperCase(),
      accountNumber: await encryptValue(this.kms, accountNumber),
      accountLastFour: accountNumber.slice(-4),
      status: VendorBankAccountStatus.Pending,
      enteredBy,
    };
  }

  private toResponse(account: VendorBankAccount): VendorBankAccountResponse {
    const { id, holderName, ifsc, status, enteredBy, decidedBy } = account;
    const { userId } = this.tenantContext;
    return {
      id,
      holderName,
      ifsc,
      status,
      ...digitsToShow(account),
      enteredBy,
      decidedBy,
      canConfirm: status === VendorBankAccountStatus.Pending && !!userId && userId !== enteredBy,
    };
  }

  private signedInUserId(): string {
    const { userId } = this.tenantContext;
    if (!userId) {
      throw new UnauthorizedError('Changing bank details needs a signed-in user: the token carries no user id');
    }
    return userId;
  }

  private async audit({ action, byUserId, account, earlier }: AccountChange): Promise<void> {
    const { tenantId, requestId, correlationId, traceId } = this.tenantContext;
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: account.id,
      action,
      oldValue: earlier ? toAuditValue(earlier) : undefined,
      newValue: toAuditValue(account),
      context: { tenantId, performedBy: byUserId, requestId, correlationId, traceId },
    });
  }
}

/** 'loose' does not check the version digit, because the ids of the demo data have no valid one. */
function hasUuidForm(id: string): boolean {
  return isUUID(id, 'loose');
}

function noLongerPending(id: string): PayoutConflictError {
  return new PayoutConflictError(`Vendor bank account ${id} is no longer pending`);
}

function toAuditValue(account: VendorBankAccount): JsonObject {
  return { id: account.id, vendorId: account.vendorId, ...digitsToShow(account) };
}

/** Nowhere before the account is confirmed: the second admin must type the digits from the vendor's paper. */
function digitsToShow({ status, accountLastFour }: VendorBankAccount): { accountLastFour?: string } {
  return status === VendorBankAccountStatus.Active ? { accountLastFour } : {};
}
