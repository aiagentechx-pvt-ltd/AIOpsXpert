import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import type { EncryptedValue, PayoutAccount, VendorPayout } from '@aiopsxpert/domain';
import {
  EntityNotFoundError,
  InvoiceStatus,
  PayoutConflictError,
  VendorBankAccountStatus,
  VendorPayoutStatus,
} from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { VendorEntity } from '../entities/contract.entity';
import { InvoiceEntity } from '../entities/invoice.entity';
import { TenantPayoutAccountEntity } from '../entities/tenant-payout-account.entity';
import { VendorBankAccountEntity } from '../entities/vendor-bank-account.entity';
import { VendorPayoutEntity } from '../entities/vendor-payout.entity';
import { TypeOrmUnitOfWork } from '../typeorm-unit-of-work';
import { TypeOrmPayoutAccountRepository } from './typeorm-payout-account.repository';
import { TypeOrmVendorBankAccountRepository } from './typeorm-vendor-bank-account.repository';
import { TypeOrmVendorPayoutRepository } from './typeorm-vendor-payout.repository';

/** Two calls started together can still run one after the other, so each race is run several times. */
const RACE_ROUNDS = 10;
const { Requested, Processing, Processed, Failed, Rejected, Reversed } = VendorPayoutStatus;

/** Payouts to one vendor, and the accounts they need. Needs DATABASE_URL to name a migrated database. */
describe('Vendor payouts', () => {
  const TENANT_ID = uuidv4();
  const VENDOR_ID = uuidv4();

  let payoutRepo: TypeOrmVendorPayoutRepository;
  let payoutAccountRepo: TypeOrmPayoutAccountRepository;
  let bankAccountRepo: TypeOrmVendorBankAccountRepository;
  let payoutAccountId: string;
  let bankAccountId: string;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    payoutRepo = new TypeOrmVendorPayoutRepository(AppDataSource.getRepository(VendorPayoutEntity));
    payoutAccountRepo = new TypeOrmPayoutAccountRepository(AppDataSource.getRepository(TenantPayoutAccountEntity));
    bankAccountRepo = new TypeOrmVendorBankAccountRepository(AppDataSource.getRepository(VendorBankAccountEntity));
    await AppDataSource.getRepository(VendorEntity).insert({
      id: VENDOR_ID,
      tenantId: TENANT_ID,
      name: 'Vendor',
      vendorCode: 'V-1',
    });
  });

  beforeEach(async () => {
    await deletePayoutsAndAccounts();
    payoutAccountId = await connectPayoutAccount();
    bankAccountId = await activateBankAccount();
  });

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deletePayoutsAndAccounts();
    await AppDataSource.getRepository(VendorEntity).delete({ tenantId: TENANT_ID });
    await AppDataSource.destroy();
  });

  async function deletePayoutsAndAccounts(): Promise<void> {
    for (const entity of [VendorPayoutEntity, TenantPayoutAccountEntity, VendorBankAccountEntity, InvoiceEntity]) {
      await AppDataSource.getRepository<{ tenantId: string }>(entity).delete({ tenantId: TENANT_ID });
    }
  }

  function encryptedValue(): EncryptedValue {
    return { ciphertext: Buffer.from('ciphertext'), wrappedKey: Buffer.from('wrapped key') };
  }

  function newPayoutAccount(): PayoutAccount {
    const now = new Date();
    return {
      id: uuidv4(),
      tenantId: TENANT_ID,
      keyId: 'key-1',
      keySecret: encryptedValue(),
      webhookSecret: encryptedValue(),
      accountNumber: encryptedValue(),
      accountLastFour: '4321',
      isActive: true,
      createdBy: 'admin-1',
      createdAt: now,
      updatedAt: now,
    };
  }

  async function connectPayoutAccount(): Promise<string> {
    return (await payoutAccountRepo.connect(newPayoutAccount())).id;
  }

  /** Replaces the vendor's active bank account, and returns the id of the new one. */
  async function activateBankAccount(): Promise<string> {
    const { id } = await bankAccountRepo.addPending({
      id: uuidv4(),
      tenantId: TENANT_ID,
      vendorId: VENDOR_ID,
      holderName: 'Vendor Private Limited',
      ifsc: 'HDFC0000001',
      accountNumber: encryptedValue(),
      accountLastFour: '8765',
      status: VendorBankAccountStatus.Pending,
      enteredBy: 'admin-1',
    });
    await bankAccountRepo.confirm(TENANT_ID, id, { decidedBy: 'admin-2', decidedAt: new Date() });
    return id;
  }

  async function storedInvoice(status = InvoiceStatus.Approved): Promise<string> {
    const id = uuidv4();
    await AppDataSource.getRepository(InvoiceEntity).insert({
      id,
      tenantId: TENANT_ID,
      vendorId: VENDOR_ID,
      invoiceNumber: `INV-${id}`,
      status,
      totalAmount: 1000,
      currency: 'INR',
    });
    return id;
  }

  function payoutOf(invoiceId: string, overrides: Partial<VendorPayout> = {}): VendorPayout {
    return {
      id: uuidv4(),
      tenantId: TENANT_ID,
      invoiceId,
      vendorId: VENDOR_ID,
      vendorBankAccountId: bankAccountId,
      payoutAccountId,
      amountPaise: 100_000,
      currency: 'INR',
      status: Requested,
      releasedBy: 'admin-3',
      releasedAt: new Date('2026-12-20T06:00:00Z'),
      ...overrides,
    };
  }

  async function statusOf(payout: VendorPayout): Promise<VendorPayoutStatus | undefined> {
    return (await payoutRepo.findById(TENANT_ID, payout.id))?.status;
  }

  describe('release', () => {
    it('#284 TC1 two releases at the same time store one payout', async () => {
      for (let round = 0; round < RACE_ROUNDS; round++) {
        const invoiceId = await storedInvoice();

        const outcomes = await Promise.allSettled([
          payoutRepo.create(payoutOf(invoiceId)),
          payoutRepo.create(payoutOf(invoiceId)),
        ]);

        const stored = outcomes.flatMap((outcome) => (outcome.status === 'fulfilled' ? [outcome.value] : []));
        const errors = outcomes.flatMap((outcome) => (outcome.status === 'rejected' ? [outcome.reason] : []));
        expect(errors).toEqual([expect.any(PayoutConflictError)]);
        expect(await payoutRepo.listByInvoice(TENANT_ID, invoiceId)).toEqual(stored);
      }
    });

    it.each([Requested, Processing])('#284 TC1 the database refuses a second payout while one is %s', async (status) => {
      const invoiceId = await storedInvoice();
      await payoutRepo.create(payoutOf(invoiceId, { status }));
      const { amountPaise, ...second } = payoutOf(invoiceId);

      await expect(
        AppDataSource.getRepository(VendorPayoutEntity).insert({ ...second, amountPaise: String(amountPaise) }),
      ).rejects.toThrow(/uq_vendor_payout_open/);
    });

    it.each([Failed, Rejected, Reversed])('#284 TC2 a new payout is stored after the earlier one ended as %s', async (status) => {
      const invoiceId = await storedInvoice();
      const earlier = await payoutRepo.create(payoutOf(invoiceId));
      await payoutRepo.changeStatus(TENANT_ID, earlier.id, { from: Requested, to: status });

      const newer = await payoutRepo.create(payoutOf(invoiceId, { releasedAt: new Date('2026-12-21T06:00:00Z') }));

      expect(await payoutRepo.listByInvoice(TENANT_ID, invoiceId)).toEqual([newer, { ...earlier, status }]);
    });

    it('#284 TC2 no new payout is stored after the earlier one was processed', async () => {
      const invoiceId = await storedInvoice();
      const processed = await payoutRepo.create(payoutOf(invoiceId, { status: Processed }));

      await expect(payoutRepo.create(payoutOf(invoiceId))).rejects.toThrow(PayoutConflictError);
      expect(await payoutRepo.listByInvoice(TENANT_ID, invoiceId)).toEqual([processed]);
    });

    it.each([InvoiceStatus.Submitted, InvoiceStatus.Rejected, InvoiceStatus.Paid])(
      '#284 an invoice that is %s gets no payout',
      async (status) => {
        await expect(payoutRepo.create(payoutOf(await storedInvoice(status)))).rejects.toThrow(PayoutConflictError);
      },
    );

    it('#284 a removed payout account sends no payout', async () => {
      const payout = payoutOf(await storedInvoice());
      await payoutAccountRepo.deactivate(TENANT_ID, payoutAccountId);

      await expect(payoutRepo.create(payout)).rejects.toThrow(PayoutConflictError);
    });

    it('#284 a replaced bank account gets no payout', async () => {
      const payout = payoutOf(await storedInvoice());
      await activateBankAccount();

      await expect(payoutRepo.create(payout)).rejects.toThrow(PayoutConflictError);
    });

    it("#284 another vendor's bank account is not paid to", async () => {
      const payout = payoutOf(await storedInvoice(), { vendorId: uuidv4() });

      await expect(payoutRepo.create(payout)).rejects.toThrow(PayoutConflictError);
    });

    it("#284 another vendor's invoice is not found", async () => {
      const invoiceId = await storedInvoice();
      const otherVendorId = uuidv4();
      await AppDataSource.getRepository(VendorEntity).insert({
        id: otherVendorId,
        tenantId: TENANT_ID,
        name: 'Other vendor',
        vendorCode: `V-${otherVendorId}`,
      });
      await AppDataSource.getRepository(InvoiceEntity).update(
        { tenantId: TENANT_ID, id: invoiceId },
        { vendorId: otherVendorId },
      );

      await expect(payoutRepo.create(payoutOf(invoiceId))).rejects.toThrow(EntityNotFoundError);
    });

    it('#284 a payout is rolled back with the unit of work it is stored in', async () => {
      const payout = payoutOf(await storedInvoice());

      const work = new TypeOrmUnitOfWork(AppDataSource).runInTransaction(async () => {
        await payoutRepo.create(payout);
        throw new Error('the audit entry was refused');
      });

      await expect(work).rejects.toThrow('the audit entry was refused');
      expect(await payoutRepo.findById(TENANT_ID, payout.id)).toBeNull();
    });
  });

  describe('change of status', () => {
    it('#284 TC3 only one of two callers changes the status', async () => {
      const payout = await payoutRepo.create(payoutOf(await storedInvoice()));
      let from = Requested;
      for (const to of [Processing, Processed, Reversed]) {
        const answers = await Promise.all([
          payoutRepo.changeStatus(TENANT_ID, payout.id, { from, to }),
          payoutRepo.changeStatus(TENANT_ID, payout.id, { from, to }),
        ]);

        expect(answers.sort()).toEqual([false, true]);
        expect(await statusOf(payout)).toBe(to);
        from = to;
      }
    });

    it('#284 a change keeps what it does not name, and the failure reason exactly as given', async () => {
      const payout = await payoutRepo.create(payoutOf(await storedInvoice()));
      const processedAt = new Date('2026-12-20T07:00:00Z');

      await payoutRepo.changeStatus(TENANT_ID, payout.id, {
        from: Requested,
        to: Failed,
        providerPayoutId: 'pout_1',
        failureReason: 'not_found_at_provider',
      });
      expect(await payoutRepo.findById(TENANT_ID, payout.id)).toEqual({
        ...payout,
        status: Failed,
        providerPayoutId: 'pout_1',
        failureReason: 'not_found_at_provider',
      });

      await payoutRepo.changeStatus(TENANT_ID, payout.id, { from: Failed, to: Processed, processedAt });
      expect(await payoutRepo.findById(TENANT_ID, payout.id)).toMatchObject({
        providerPayoutId: 'pout_1',
        failureReason: 'not_found_at_provider',
        processedAt,
      });
    });

    it("#284 the provider's id belongs to one payout of an account", async () => {
      const first = await payoutRepo.create(payoutOf(await storedInvoice()));
      const second = await payoutRepo.create(payoutOf(await storedInvoice()));
      const accepted = { from: Requested, to: Processing, providerPayoutId: 'pout_1' };
      await payoutRepo.changeStatus(TENANT_ID, first.id, accepted);

      await expect(payoutRepo.changeStatus(TENANT_ID, second.id, accepted)).rejects.toThrow(/uq_vendor_payout_provider_payout/);
    });
  });

  it.each([100, 99_999_999_999_999])('#284 TC5 the amount comes back as a whole number: %i', async (amountPaise) => {
    const payout = await payoutRepo.create(payoutOf(await storedInvoice(), { amountPaise }));

    expect(payout.amountPaise).toBe(amountPaise);
    expect((await payoutRepo.findById(TENANT_ID, payout.id))?.amountPaise).toBe(amountPaise);
  });

  describe('payout account with an open payout', () => {
    it.each([Requested, Processing])('#284 it is neither removed nor replaced while the payout is %s', async (status) => {
      await payoutRepo.create(payoutOf(await storedInvoice(), { status }));
      const account = await payoutAccountRepo.findActive(TENANT_ID);

      await expect(payoutAccountRepo.deactivate(TENANT_ID, payoutAccountId)).rejects.toThrow(PayoutConflictError);
      await expect(payoutAccountRepo.connect(newPayoutAccount())).rejects.toThrow(PayoutConflictError);
      expect(await payoutAccountRepo.findActive(TENANT_ID)).toEqual(account);
    });

    it('#284 it can be removed once the payout has ended', async () => {
      const payout = await payoutRepo.create(payoutOf(await storedInvoice()));
      await payoutRepo.changeStatus(TENANT_ID, payout.id, { from: Requested, to: Processed });

      await payoutAccountRepo.deactivate(TENANT_ID, payoutAccountId);

      expect(await payoutAccountRepo.findActive(TENANT_ID)).toBeNull();
    });

    it.each([
      { change: 'removed', run: () => payoutAccountRepo.deactivate(TENANT_ID, payoutAccountId) },
      { change: 'replaced', run: () => payoutAccountRepo.connect(newPayoutAccount()) },
    ])('#284 of a release and the account being $change at the same time, one is refused', async ({ run }) => {
      for (let round = 0; round < RACE_ROUNDS; round++) {
        const payout = payoutOf(await storedInvoice());

        const outcomes = await Promise.allSettled([payoutRepo.create(payout), run()]);

        expect(outcomes.filter(({ status }) => status === 'rejected')).toEqual([
          { status: 'rejected', reason: expect.any(PayoutConflictError) },
        ]);
        await payoutRepo.changeStatus(TENANT_ID, payout.id, { from: Requested, to: Failed });
        payoutAccountId = await connectPayoutAccount();
      }
    });

    it('#284 a connection that waited does not replace an account it has not checked', async () => {
      const newer = newPayoutAccount();
      let startWaiting = (): void => undefined;
      const started = new Promise<void>((resolve) => (startWaiting = resolve));
      // Set up here, outside the unit of work, so that it runs in a transaction of its own.
      const waitingConnection = started.then(() => payoutAccountRepo.connect(newPayoutAccount()));
      const refusal = expect(waitingConnection).rejects.toThrow(PayoutConflictError);

      await new TypeOrmUnitOfWork(AppDataSource).runInTransaction(async () => {
        await payoutAccountRepo.connect(newer);
        await payoutRepo.create(payoutOf(await storedInvoice(), { payoutAccountId: newer.id }));
        startWaiting();
        await vi.waitFor(async () => expect(await countWaitingForPayoutAccount()).toBeGreaterThan(0));
      });

      await refusal;
      expect((await payoutAccountRepo.findActive(TENANT_ID))?.id).toBe(newer.id);
    });

    /**
     * Matches the alias at the start of the query, because PostgreSQL keeps only the first 1,023 bytes.
     * Other test files run at the same time, so this can also count one of their connections.
     */
    async function countWaitingForPayoutAccount(): Promise<number> {
      const rows = await AppDataSource.query(
        `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'
           AND query LIKE '%TenantPayoutAccountEntity%'`,
      );
      return rows.length;
    }
  });
});
