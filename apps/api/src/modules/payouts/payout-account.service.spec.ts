import { randomBytes } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnvKmsClient } from '@aiopsxpert/ai';
import { AuditEngine } from '@aiopsxpert/audit';
import {
  EntityNotFoundError,
  GatewayError,
  PayoutConflictError,
  TenantContext,
  UnauthorizedError,
  ValidationError,
} from '@aiopsxpert/domain';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { InMemoryPayoutAccountRepository, InMemoryUnitOfWork } from './in-memory-payout-account.test';
import { PayoutAccountService } from './payout-account.service';
import { decryptValue } from './value-encryption';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
const ADMIN_USER_ID = 'user-admin';
const REQUEST = { keyId: 'rzp_test_AbC123', keySecret: 'a-key-secret', accountNumber: '7878780080310316' };
const NEW_REQUEST = { keyId: 'rzp_live_XyZ789', keySecret: 'another-key-secret', accountNumber: '4564561122334455' };

const ACCEPTED = { status: 200, body: { entity: 'collection', count: 0, items: [] } };
const REFUSED = { status: 401, body: { error: { code: 'BAD_REQUEST_ERROR', description: 'Authentication failed' } } };
const NO_CLEAR_ANSWER = { status: 503, body: {} };

const accountRepo = new InMemoryPayoutAccountRepository();
const auditLogRepo = new InMemoryAuditLogRepository();
const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
const askProvider = vi.fn<typeof fetch>();

function providerAnswers({ status, body }: { status: number; body: object }): void {
  askProvider.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

function serviceFor(signedIn: { tenantId: string; userId?: string }): PayoutAccountService {
  const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
  const unitOfWork = new InMemoryUnitOfWork(accountRepo, auditLogRepo);
  return new PayoutAccountService(accountRepo, kms, auditService, TenantContext.create(signedIn), unitOfWork);
}

const service = serviceFor({ tenantId: TENANT_A, userId: ADMIN_USER_ID });

describe('PayoutAccountService', () => {
  beforeEach(() => {
    accountRepo.stored = [];
    accountRepo.hasOpenPayout = false;
    auditLogRepo.saved.length = 0;
    vi.stubGlobal('fetch', askProvider);
    askProvider.mockClear();
    providerAnswers(ACCEPTED);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('#287 TC1 refused keys are not stored', async () => {
    providerAnswers(REFUSED);

    const connecting = service.connect(REQUEST);

    await expect(connecting).rejects.toBeInstanceOf(ValidationError);
    await expect(connecting).rejects.toThrow(
      'RazorpayX refused this account. Could not test the connection (status 401): Authentication failed',
    );
    expect(accountRepo.stored).toEqual([]);
    expect(auditLogRepo.saved).toEqual([]);
  });

  it('#287 TC1 refused keys leave the connected account in use', async () => {
    const { id } = await service.connect(REQUEST);
    providerAnswers(REFUSED);

    await expect(service.connect(NEW_REQUEST)).rejects.toBeInstanceOf(ValidationError);

    expect(await service.find()).toMatchObject({ connected: true, id });
  });

  it('#287 without a clear answer from the provider nothing is stored', async () => {
    providerAnswers(NO_CLEAR_ANSWER);

    await expect(service.connect(REQUEST)).rejects.toBeInstanceOf(GatewayError);

    expect(accountRepo.stored).toEqual([]);
  });

  it('#287 connecting stores what the provider accepted, encrypted, and audits it', async () => {
    const connected = await service.connect(REQUEST);

    const [stored] = accountRepo.stored;
    expect(stored).toMatchObject({ tenantId: TENANT_A, keyId: REQUEST.keyId, accountLastFour: '0316', createdBy: ADMIN_USER_ID });
    expect(stored.keySecret && (await decryptValue(kms, stored.keySecret))).toBe(REQUEST.keySecret);
    expect(await decryptValue(kms, stored.accountNumber)).toBe(REQUEST.accountNumber);
    expect(await decryptValue(kms, stored.webhookSecret)).toBe(connected.webhookSecret);
    expect(connected.webhookSecret).toMatch(/^[0-9a-f]{64}$/);
    expect(auditLogRepo.saved).toEqual([
      expect.objectContaining({
        tenantId: TENANT_A,
        entityType: 'PAYOUT_ACCOUNT',
        entityId: stored.id,
        action: 'CONNECT',
        userId: ADMIN_USER_ID,
        changes: { old: undefined, new: { id: stored.id, keyId: REQUEST.keyId, accountLastFour: '0316' } },
      }),
    ]);
  });

  it('#287 a new account replaces the earlier one, and the audit row names both', async () => {
    const earlier = await service.connect(REQUEST);
    const current = await service.connect(NEW_REQUEST);

    expect(await service.find()).toMatchObject({ id: current.id, mode: 'live' });
    expect(auditLogRepo.saved.at(-1)?.changes).toEqual({
      old: { id: earlier.id, keyId: REQUEST.keyId, accountLastFour: '0316' },
      new: { id: current.id, keyId: NEW_REQUEST.keyId, accountLastFour: '4455' },
    });
  });

  it('#287 the answer shows the account, its mode, its webhook path and the server addresses', async () => {
    vi.stubEnv('PAYOUT_SERVER_ADDRESSES', '203.0.113.10, 203.0.113.11,');
    const { id } = await service.connect(REQUEST);

    expect(await service.find()).toEqual({
      connected: true,
      id,
      keyId: REQUEST.keyId,
      mode: 'test',
      accountLastFour: '0316',
      testedAt: expect.any(Date),
      webhookPath: `/payouts/webhook/razorpay/${id}`,
      serverAddresses: ['203.0.113.10', '203.0.113.11'],
    });
  });

  it('#287 a tenant without an account sees the server addresses, and has nothing to test or remove', async () => {
    vi.stubEnv('PAYOUT_SERVER_ADDRESSES', undefined);

    expect(await service.find()).toEqual({ connected: false, serverAddresses: [] });
    await expect(service.test()).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(service.remove()).rejects.toBeInstanceOf(EntityNotFoundError);
  });

  it("#287 a tenant never reaches another tenant's account", async () => {
    await service.connect(REQUEST);
    const otherTenant = serviceFor({ tenantId: TENANT_B, userId: 'user-b' });

    expect(await otherTenant.find()).toMatchObject({ connected: false });
    await expect(otherTenant.remove()).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(await service.find()).toMatchObject({ connected: true });
  });

  it('#287 a test asks the provider with the stored keys, stores the time and is audited', async () => {
    const { id } = await service.connect(REQUEST);
    const testedAt = new Date('2030-01-01T00:00:00Z');
    vi.useFakeTimers({ now: testedAt });

    const tested = await service.test().finally(() => vi.useRealTimers());

    const [address, call] = askProvider.mock.calls[1];
    expect(new URL(String(address)).searchParams.get('account_number')).toBe(REQUEST.accountNumber);
    const basicToken = Buffer.from(`${REQUEST.keyId}:${REQUEST.keySecret}`).toString('base64');
    expect(new Headers(call?.headers).get('Authorization')).toBe(`Basic ${basicToken}`);
    expect(tested).toMatchObject({ id, testedAt });
    expect(await service.find()).toMatchObject({ testedAt });
    expect(auditLogRepo.saved.at(-1)).toMatchObject({ action: 'TEST', entityId: id, userId: ADMIN_USER_ID });
  });

  it('#287 a test that the provider refuses keeps the account and the time of the last test', async () => {
    await service.connect(REQUEST);
    const before = await service.find();
    providerAnswers(REFUSED);

    await expect(service.test()).rejects.toBeInstanceOf(ValidationError);

    expect(await service.find()).toEqual(before);
    expect(auditLogRepo.saved).toHaveLength(1);
  });

  it('#287 a test of an account that another admin removes or replaces meanwhile is not recorded', async () => {
    await service.connect(REQUEST);
    askProvider.mockImplementationOnce(async () => {
      await service.connect(NEW_REQUEST);
      return Response.json(ACCEPTED.body);
    });
    await expect(service.test()).rejects.toBeInstanceOf(PayoutConflictError);

    askProvider.mockImplementationOnce(async () => {
      await service.remove();
      return Response.json(ACCEPTED.body);
    });
    await expect(service.test()).rejects.toBeInstanceOf(EntityNotFoundError);

    expect(auditLogRepo.saved.map((log) => log.action)).toEqual(['CONNECT', 'CONNECT', 'REMOVE']);
  });

  it('#287 a removed account loses its key secret, keeps its webhook secret and is audited', async () => {
    const { id } = await service.connect(REQUEST);

    await service.remove();

    expect(await service.find()).toMatchObject({ connected: false });
    const [removed] = accountRepo.stored;
    expect(removed.keySecret).toBeUndefined();
    expect(removed.webhookSecret).toBeDefined();
    expect(auditLogRepo.saved.at(-1)).toMatchObject({ action: 'REMOVE', entityId: id, userId: ADMIN_USER_ID });
  });

  it('#287 TC4 an account with an open payout is neither removed nor replaced', async () => {
    const { id } = await service.connect(REQUEST);
    accountRepo.hasOpenPayout = true;

    await expect(service.remove()).rejects.toBeInstanceOf(PayoutConflictError);
    await expect(service.connect(NEW_REQUEST)).rejects.toBeInstanceOf(PayoutConflictError);

    expect(await service.find()).toMatchObject({ connected: true, id });
    expect(auditLogRepo.saved).toHaveLength(1);
  });

  it('#287 a change whose audit row cannot be saved is undone', async () => {
    vi.spyOn(auditLogRepo, 'save').mockRejectedValue(new Error('Audit row refused'));

    await expect(service.connect(REQUEST)).rejects.toThrow('Audit row refused');

    expect(accountRepo.stored).toEqual([]);
  });

  it('#287 a change without a signed-in user is refused before the provider is asked', async () => {
    const nobody = serviceFor({ tenantId: TENANT_A });

    await expect(nobody.connect(REQUEST)).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(nobody.test()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(nobody.remove()).rejects.toBeInstanceOf(UnauthorizedError);

    expect(askProvider).not.toHaveBeenCalled();
  });
});
