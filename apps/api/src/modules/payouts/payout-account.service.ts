import { randomBytes } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { KmsClient } from '@aiopsxpert/ai';
import {
  ConnectedPayoutAccountResponse,
  ConnectPayoutAccountRequest,
  NoPayoutAccountResponse,
  PayoutAccountResponse,
} from '@aiopsxpert/api-contracts';
import {
  EntityNotFoundError,
  GatewayError,
  JsonObject,
  PAYOUT_ACCOUNT_REPOSITORY,
  PayoutAccount,
  PayoutAccountRepository,
  PayoutConflictError,
  TenantContext,
  UNIT_OF_WORK,
  UnauthorizedError,
  UnitOfWork,
  ValidationError,
} from '@aiopsxpert/domain';
import { PayoutOutcomeUnknownError, PayoutRefusedError, RazorpayPayoutClient } from '@aiopsxpert/integration';
import { createId } from '@aiopsxpert/utils';
import { KMS_CLIENT } from '../ai/ai.tokens';
import { AppAuditService } from '../audit/app-audit.service';
import { decryptValue, encryptValue } from './value-encryption';

const AUDIT_ENTITY_TYPE = 'PAYOUT_ACCOUNT';
const WEBHOOK_SECRET_BYTES = 32;
const TEST_KEY_PREFIX = 'rzp_test_';

interface AccountChange {
  action: 'CONNECT' | 'TEST' | 'REMOVE';
  byUserId: string;
  account: PayoutAccount;
  oldValue?: JsonObject;
  newValue?: JsonObject;
}

/**
 * Connects, tests and removes the RazorpayX account a tenant pays its vendors from.
 * The tenant and the user come from the token. Secrets are decrypted only for a call to the provider,
 * and never put in an answer, a log or an audit row; only the answer to `connect` holds the new webhook secret.
 */
@Injectable()
export class PayoutAccountService {
  constructor(
    @Inject(PAYOUT_ACCOUNT_REPOSITORY)
    private readonly accountRepo: PayoutAccountRepository,
    @Inject(KMS_CLIENT)
    private readonly kms: KmsClient,
    private readonly auditService: AppAuditService,
    private readonly tenantContext: TenantContext,
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async find(): Promise<PayoutAccountResponse | NoPayoutAccountResponse> {
    const account = await this.accountRepo.findActive(this.tenantContext.tenantId);
    return account ? toResponse(account) : { connected: false, serverAddresses: serverAddresses() };
  }

  /** Stores nothing when the provider does not accept the keys. An earlier account is replaced. */
  async connect(request: ConnectPayoutAccountRequest): Promise<ConnectedPayoutAccountResponse> {
    const byUserId = this.signedInUserId();
    await testConnection(new RazorpayPayoutClient(request.keyId, request.keySecret, request.accountNumber));

    const webhookSecret = randomBytes(WEBHOOK_SECRET_BYTES).toString('hex');
    const account = await this.encryptAccount(request, webhookSecret, byUserId);
    const stored = await this.unitOfWork.runInTransaction(async () => {
      const before = await this.accountRepo.findActive(account.tenantId);
      const after = await this.accountRepo.connect(account);
      await this.audit({
        action: 'CONNECT',
        byUserId,
        account: after,
        oldValue: before ? toAuditValue(before) : undefined,
        newValue: toAuditValue(after),
      });
      return after;
    });
    return { ...toResponse(stored), webhookSecret };
  }

  async test(): Promise<PayoutAccountResponse> {
    const byUserId = this.signedInUserId();
    const account = await this.activeAccount();
    await testConnection(await this.openClient(account));

    const tested = { ...account, testedAt: new Date() };
    await this.unitOfWork.runInTransaction(async () => {
      // The provider can take seconds to answer, and another admin may have changed the account by then.
      const current = await this.activeAccount();
      if (current.id !== account.id) throw new PayoutConflictError(`Payout account ${account.id} was replaced during its test`);
      await this.accountRepo.recordTest(tested.tenantId, tested.id, tested.testedAt);
      await this.audit({ action: 'TEST', byUserId, account, newValue: toAuditValue(account) });
    });
    return toResponse(tested);
  }

  async remove(): Promise<void> {
    const byUserId = this.signedInUserId();
    await this.unitOfWork.runInTransaction(async () => {
      const account = await this.activeAccount();
      await this.accountRepo.deactivate(account.tenantId, account.id);
      await this.audit({ action: 'REMOVE', byUserId, account, oldValue: toAuditValue(account) });
    });
  }

  private async activeAccount(): Promise<PayoutAccount> {
    const account = await this.accountRepo.findActive(this.tenantContext.tenantId);
    if (!account) throw new EntityNotFoundError('Active payout account');
    return account;
  }

  private async encryptAccount(
    request: ConnectPayoutAccountRequest,
    webhookSecret: string,
    createdBy: string,
  ): Promise<PayoutAccount> {
    const now = new Date();
    return {
      id: createId(),
      tenantId: this.tenantContext.tenantId,
      keyId: request.keyId,
      keySecret: await encryptValue(this.kms, request.keySecret),
      webhookSecret: await encryptValue(this.kms, webhookSecret),
      accountNumber: await encryptValue(this.kms, request.accountNumber),
      accountLastFour: request.accountNumber.slice(-4),
      isActive: true,
      testedAt: now,
      createdBy,
      createdAt: now,
      updatedAt: now,
    };
  }

  private async openClient(account: PayoutAccount): Promise<RazorpayPayoutClient> {
    if (!account.keySecret) throw new Error(`Active payout account ${account.id} has no key secret`);
    const keySecret = await decryptValue(this.kms, account.keySecret);
    const accountNumber = await decryptValue(this.kms, account.accountNumber);
    return new RazorpayPayoutClient(account.keyId, keySecret, accountNumber);
  }

  private signedInUserId(): string {
    const { userId } = this.tenantContext;
    if (!userId) {
      throw new UnauthorizedError('Changing the payout account needs a signed-in user: the token carries no user id');
    }
    return userId;
  }

  private async audit({ action, byUserId, account, oldValue, newValue }: AccountChange): Promise<void> {
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: account.id,
      action,
      oldValue,
      newValue,
      context: {
        tenantId: account.tenantId,
        performedBy: byUserId,
        requestId: this.tenantContext.requestId,
        correlationId: this.tenantContext.correlationId,
        traceId: this.tenantContext.traceId,
      },
    });
  }
}

/** The client has already taken the keys and account numbers out of its error texts. */
async function testConnection(client: RazorpayPayoutClient): Promise<void> {
  try {
    await client.testConnection();
  } catch (error) {
    if (error instanceof PayoutRefusedError) throw new ValidationError(`RazorpayX refused this account. ${error.message}`);
    if (error instanceof PayoutOutcomeUnknownError) throw new GatewayError(`RazorpayX gave no clear answer. ${error.message}`);
    throw error;
  }
}

function toResponse(account: PayoutAccount): PayoutAccountResponse {
  return {
    connected: true,
    id: account.id,
    keyId: account.keyId,
    mode: account.keyId.startsWith(TEST_KEY_PREFIX) ? 'test' : 'live',
    accountLastFour: account.accountLastFour,
    testedAt: account.testedAt,
    webhookPath: `/payouts/webhook/razorpay/${account.id}`,
    serverAddresses: serverAddresses(),
  };
}

function serverAddresses(): string[] {
  const addresses = (process.env.PAYOUT_SERVER_ADDRESSES ?? '').split(',').map((address) => address.trim());
  return addresses.filter(Boolean);
}

function toAuditValue({ id, keyId, accountLastFour }: PayoutAccount): JsonObject {
  return { id, keyId, accountLastFour };
}
