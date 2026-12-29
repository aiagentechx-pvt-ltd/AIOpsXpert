import { randomBytes } from 'crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { QueryFailedError } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import type { EncryptedValue, Invoice, PayoutAccount, VendorBankAccount } from '@aiopsxpert/domain';
import {
  EntityNotFoundError,
  InvoiceStatus,
  PayoutConflictError,
  VendorBankAccountStatus,
  VendorPayoutStatus,
} from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { VendorEntity } from '../entities/contract.entity';
import { InvoiceLineItemEntity } from '../entities/invoice-line-item.entity';
import { InvoiceEntity } from '../entities/invoice.entity';
import { TenantPayoutAccountEntity } from '../entities/tenant-payout-account.entity';
import { VendorBankAccountEntity } from '../entities/vendor-bank-account.entity';
import { VendorPayoutEntity } from '../entities/vendor-payout.entity';
import { TypeOrmUnitOfWork } from '../typeorm-unit-of-work';
import { TypeOrmInvoiceRepository } from './typeorm-invoice.repository';
import { TypeOrmPayoutAccountRepository } from './typeorm-payout-account.repository';
import { TypeOrmVendorBankAccountRepository } from './typeorm-vendor-bank-account.repository';
import { TypeOrmVendorPayoutRepository } from './typeorm-vendor-payout.repository';

/** Two calls started together can still run one after the other, so each race is run several times. */
const RACE_ROUNDS = 10;
const DECISION = { decidedBy: 'admin-2', decidedAt: new Date('2026-12-20T06:00:00Z') };

describe('Tenant Isolation Integration (Vendor payment)', () => {
  // The ids and tenantId are `uuid` columns, so all must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const VENDOR_OF_A = uuidv4();
  const VENDOR_OF_B = uuidv4();

  let payoutAccountRepo: TypeOrmPayoutAccountRepository;
  let bankAccountRepo: TypeOrmVendorBankAccountRepository;
  let invoiceRepo: TypeOrmInvoiceRepository;
  let payoutRepo: TypeOrmVendorPayoutRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    payoutAccountRepo = new TypeOrmPayoutAccountRepository(AppDataSource.getRepository(TenantPayoutAccountEntity));
    bankAccountRepo = new TypeOrmVendorBankAccountRepository(AppDataSource.getRepository(VendorBankAccountEntity));
    payoutRepo = new TypeOrmVendorPayoutRepository(AppDataSource.getRepository(VendorPayoutEntity));
    invoiceRepo = new TypeOrmInvoiceRepository(
      AppDataSource.getRepository(InvoiceEntity),
      AppDataSource.getRepository(InvoiceLineItemEntity),
    );
    await AppDataSource.getRepository(VendorEntity).insert([
      { id: VENDOR_OF_A, tenantId: TENANT_A, name: 'Vendor of A', vendorCode: 'V-1' },
      { id: VENDOR_OF_B, tenantId: TENANT_B, name: 'Vendor of B', vendorCode: 'V-1' },
    ]);
  });

  beforeEach(deletePayoutsAccountsAndInvoices);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deletePayoutsAccountsAndInvoices();
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(VendorEntity).delete({ tenantId });
    }
    await AppDataSource.destroy();
  });

  async function deletePayoutsAccountsAndInvoices(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(VendorPayoutEntity).delete({ tenantId });
      await AppDataSource.getRepository(TenantPayoutAccountEntity).delete({ tenantId });
      await AppDataSource.getRepository(VendorBankAccountEntity).delete({ tenantId });
      await AppDataSource.getRepository(InvoiceEntity).delete({ tenantId });
    }
  }

  // Random bytes hold values that are not valid text, so a column that stored text would change them.
  function encryptedValue(): EncryptedValue {
    return { ciphertext: randomBytes(64), wrappedKey: randomBytes(60) };
  }

  function payoutAccountFor(tenantId: string): PayoutAccount {
    return {
      id: uuidv4(),
      tenantId,
      keyId: 'key-1',
      keySecret: encryptedValue(),
      webhookSecret: encryptedValue(),
      accountNumber: encryptedValue(),
      accountLastFour: '4321',
      isActive: true,
      createdBy: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  function bankAccountFor(tenantId: string, vendorId: string): VendorBankAccount {
    return {
      id: uuidv4(),
      tenantId,
      vendorId,
      holderName: 'Vendor Private Limited',
      ifsc: 'HDFC0000001',
      accountNumber: encryptedValue(),
      accountLastFour: '8765',
      status: VendorBankAccountStatus.Pending,
      enteredBy: 'admin-1',
    };
  }

  async function activeBankAccountFor(tenantId: string, vendorId: string): Promise<VendorBankAccount> {
    const account = await bankAccountRepo.addPending(bankAccountFor(tenantId, vendorId));
    await bankAccountRepo.confirm(tenantId, account.id, DECISION);
    return account;
  }

  async function statusOf(account: VendorBankAccount): Promise<VendorBankAccountStatus | undefined> {
    return (await bankAccountRepo.findById(account.tenantId, account.id))?.status;
  }

  async function storedInvoice(status: InvoiceStatus): Promise<Invoice> {
    return invoiceRepo.save({
      id: uuidv4(),
      tenantId: TENANT_A,
      vendorId: VENDOR_OF_A,
      invoiceNumber: `INV-${uuidv4()}`,
      status,
      totalAmount: 1000,
      currency: 'INR',
      approvedAt: new Date('2026-12-01T06:00:00Z'),
      approvedBy: 'approver-1',
      paidAt: new Date('2026-12-02T06:00:00Z'),
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
    });
  }

  describe('#283 TC1 a tenant reads and changes only its own payout account and vendor bank accounts', () => {
    it('its payout account', async () => {
      const accountOfA = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
      const accountOfB = await payoutAccountRepo.connect(payoutAccountFor(TENANT_B));

      expect(await payoutAccountRepo.findActive(TENANT_A)).toEqual(accountOfA);
      await expect(payoutAccountRepo.recordTest(TENANT_A, accountOfB.id, new Date())).rejects.toThrow(EntityNotFoundError);
      await expect(payoutAccountRepo.deactivate(TENANT_A, accountOfB.id)).rejects.toThrow(EntityNotFoundError);
      expect(await payoutAccountRepo.findActive(TENANT_B)).toEqual(accountOfB);
    });

    it('its vendor bank accounts', async () => {
      const activeOfB = await activeBankAccountFor(TENANT_B, VENDOR_OF_B);
      const pendingOfB = await bankAccountRepo.addPending(bankAccountFor(TENANT_B, VENDOR_OF_B));

      expect(await bankAccountRepo.findById(TENANT_A, activeOfB.id)).toBeNull();
      expect(await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_B)).toBeNull();
      expect(await bankAccountRepo.findPending(TENANT_A, VENDOR_OF_B)).toBeNull();
      expect(await bankAccountRepo.confirm(TENANT_A, pendingOfB.id, DECISION)).toBe(false);
      expect(await bankAccountRepo.reject(TENANT_A, pendingOfB.id, DECISION)).toBe(false);
      await expect(
        bankAccountRepo.recordProviderAccount(TENANT_A, activeOfB.id, {
          providerPayoutAccountId: uuidv4(),
          providerFundAccountId: 'fund-1',
        }),
      ).rejects.toThrow(EntityNotFoundError);
      expect(await bankAccountRepo.findPending(TENANT_B, VENDOR_OF_B)).toEqual(pendingOfB);
      expect((await bankAccountRepo.findActive(TENANT_B, VENDOR_OF_B))?.providerFundAccountId).toBeUndefined();
    });

    it("a bank account cannot be added to another tenant's vendor", async () => {
      await expect(bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_B))).rejects.toThrow(EntityNotFoundError);
    });

    it('an invoice of another tenant is not reopened', async () => {
      const invoice = await storedInvoice(InvoiceStatus.Paid);

      expect(await invoiceRepo.reopen(TENANT_B, invoice.id)).toBe(false);
      expect((await invoiceRepo.findById(TENANT_A, invoice.id))?.status).toBe(InvoiceStatus.Paid);
    });
  });

  it('#284 TC4 a tenant reads only its own payouts', async () => {
    const payoutAccountOfA = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
    const payoutAccountOfB = await payoutAccountRepo.connect(payoutAccountFor(TENANT_B));
    const bankAccountOfA = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
    const invoiceOfA = await storedInvoice(InvoiceStatus.Approved);
    const payout = {
      id: uuidv4(),
      tenantId: TENANT_A,
      invoiceId: invoiceOfA.id,
      vendorId: VENDOR_OF_A,
      vendorBankAccountId: bankAccountOfA.id,
      payoutAccountId: payoutAccountOfA.id,
      amountPaise: 100_000,
      currency: 'INR',
      status: VendorPayoutStatus.Requested,
      releasedBy: 'admin-3',
      releasedAt: new Date('2026-12-20T06:00:00Z'),
    };

    await payoutRepo.create(payout);

    expect(await payoutRepo.findById(TENANT_B, payout.id)).toBeNull();
    expect(await payoutRepo.listByInvoice(TENANT_B, invoiceOfA.id)).toEqual([]);
    const change = { from: VendorPayoutStatus.Requested, to: VendorPayoutStatus.Failed };
    expect(await payoutRepo.changeStatus(TENANT_B, payout.id, change)).toBe(false);
    expect(await payoutRepo.findById(TENANT_A, payout.id)).toEqual(payout);

    // Tenant B gets one step further each time: with its own payout account, and then with its own bank account.
    const payoutOfB = { ...payout, id: uuidv4(), tenantId: TENANT_B };
    await expect(payoutRepo.create(payoutOfB)).rejects.toThrow(`Payout account ${payoutAccountOfA.id}`);
    payoutOfB.payoutAccountId = payoutAccountOfB.id;
    await expect(payoutRepo.create(payoutOfB)).rejects.toThrow(`Vendor bank account ${bankAccountOfA.id}`);
    payoutOfB.vendorBankAccountId = await bankAccountOfBForVendorOfA();
    await expect(payoutRepo.create(payoutOfB)).rejects.toThrow(EntityNotFoundError);
  });

  /** The repository refuses another tenant's vendor, so the row is stored without it. */
  async function bankAccountOfBForVendorOfA(): Promise<string> {
    const { id, accountNumber, ...account } = bankAccountFor(TENANT_B, VENDOR_OF_A);
    await AppDataSource.getRepository(VendorBankAccountEntity).insert({
      ...account,
      id,
      accountNumber: accountNumber.ciphertext,
      accountNumberWrappedKey: accountNumber.wrappedKey,
      status: VendorBankAccountStatus.Active,
    });
    return id;
  }

  describe('vendor bank account', () => {
    it('#283 TC2 two confirmations at the same time leave one active bank account', async () => {
      for (let round = 0; round < RACE_ROUNDS; round++) {
        const earlier = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
        const pending = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));

        const answers = await Promise.all([
          bankAccountRepo.confirm(TENANT_A, pending.id, DECISION),
          bankAccountRepo.confirm(TENANT_A, pending.id, DECISION),
        ]);

        expect(answers.sort()).toEqual([false, true]);
        expect((await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_A))?.id).toBe(pending.id);
        expect(await statusOf(earlier)).toBe(VendorBankAccountStatus.Replaced);
      }
    });

    it('#283 TC2 the database refuses a second active bank account', async () => {
      const active = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
      const pending = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));

      await expect(
        AppDataSource.getRepository(VendorBankAccountEntity).update(
          { tenantId: TENANT_A, id: pending.id },
          { status: VendorBankAccountStatus.Active },
        ),
      ).rejects.toThrow(/uq_vendor_bank_account_active/);
      expect((await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_A))?.id).toBe(active.id);
    });

    it('#283 TC2 the earlier account stays active when the new one cannot be stored', async () => {
      const active = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
      const pending = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));
      const timeTheDatabaseRefuses = new Date(Number.NaN);

      await expect(
        bankAccountRepo.confirm(TENANT_A, pending.id, { ...DECISION, decidedAt: timeTheDatabaseRefuses }),
      ).rejects.toThrow(QueryFailedError);
      expect(await statusOf(active)).toBe(VendorBankAccountStatus.Active);
      expect(await statusOf(pending)).toBe(VendorBankAccountStatus.Pending);
    });

    it('#283 a confirmed account keeps who decided and when', async () => {
      const account = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);

      expect(await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_A)).toEqual({
        ...account,
        ...DECISION,
        status: VendorBankAccountStatus.Active,
      });
    });

    it('#283 a newer pending account supersedes the earlier one and leaves the active one in use', async () => {
      const active = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
      const superseded = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));
      const newer = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));

      expect(await bankAccountRepo.findPending(TENANT_A, VENDOR_OF_A)).toEqual(newer);
      expect(await bankAccountRepo.findById(TENANT_A, superseded.id)).toEqual({
        ...superseded,
        status: VendorBankAccountStatus.Rejected,
      });
      expect((await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_A))?.id).toBe(active.id);
    });

    it('#283 two pending accounts added at the same time leave one pending', async () => {
      for (let round = 0; round < RACE_ROUNDS; round++) {
        const added = await Promise.all([
          bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A)),
          bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A)),
        ]);

        const statuses = await Promise.all(added.map(statusOf));
        expect(statuses.sort()).toEqual([VendorBankAccountStatus.Pending, VendorBankAccountStatus.Rejected]);
      }
    });

    it('#283 a rejected account cannot be confirmed later, and the active one stays', async () => {
      const active = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
      const refused = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));

      expect(await bankAccountRepo.reject(TENANT_A, refused.id, DECISION)).toBe(true);
      expect(await bankAccountRepo.confirm(TENANT_A, refused.id, DECISION)).toBe(false);
      expect(await bankAccountRepo.findById(TENANT_A, refused.id)).toEqual({
        ...refused,
        ...DECISION,
        status: VendorBankAccountStatus.Rejected,
      });
      expect((await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_A))?.id).toBe(active.id);
    });

    it("#283 the provider's id is kept with the payout account it belongs to", async () => {
      const account = await activeBankAccountFor(TENANT_A, VENDOR_OF_A);
      const providerAccount = { providerPayoutAccountId: uuidv4(), providerFundAccountId: 'fund-1' };

      await bankAccountRepo.recordProviderAccount(TENANT_A, account.id, providerAccount);

      expect(await bankAccountRepo.findActive(TENANT_A, VENDOR_OF_A)).toMatchObject(providerAccount);
    });
  });

  describe('payout account', () => {
    it('#283 connecting a second account makes the earlier one inactive and erases its key secret', async () => {
      const earlier = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
      const newer = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));

      expect(await payoutAccountRepo.findActive(TENANT_A)).toEqual(newer);
      expect(await storedKeySecret(earlier.id)).toEqual({ keySecret: null, keySecretWrappedKey: null });
      expect(await payoutAccountRepo.findForWebhook(earlier.id)).toMatchObject({
        isActive: false,
        webhookSecret: earlier.webhookSecret,
      });
    });

    it('#283 of two accounts connected at the same time, one is active and the other is a conflict or replaced', async () => {
      for (let round = 0; round < RACE_ROUNDS; round++) {
        const outcomes = await Promise.allSettled([
          payoutAccountRepo.connect(payoutAccountFor(TENANT_A)),
          payoutAccountRepo.connect(payoutAccountFor(TENANT_A)),
        ]);

        for (const outcome of outcomes) {
          if (outcome.status === 'rejected') expect(outcome.reason).toBeInstanceOf(PayoutConflictError);
        }
        expect(await countActivePayoutAccounts()).toBe(1);
      }
    });

    it('#283 a removed account loses its key secret and keeps its webhook secret', async () => {
      const account = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));

      await payoutAccountRepo.deactivate(TENANT_A, account.id);

      expect(await payoutAccountRepo.findActive(TENANT_A)).toBeNull();
      expect(await storedKeySecret(account.id)).toEqual({ keySecret: null, keySecretWrappedKey: null });
      const removed = await payoutAccountRepo.findForWebhook(account.id);
      expect(removed?.keySecret).toBeUndefined();
      expect(removed?.webhookSecret).toEqual(account.webhookSecret);
    });

    it('#283 the time of the last test is kept', async () => {
      const account = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
      const testedAt = new Date('2026-12-21T06:00:00Z');

      await payoutAccountRepo.recordTest(TENANT_A, account.id, testedAt);

      expect((await payoutAccountRepo.findActive(TENANT_A))?.testedAt).toEqual(testedAt);
    });

    async function storedKeySecret(id: string): Promise<Pick<TenantPayoutAccountEntity, 'keySecret' | 'keySecretWrappedKey'>> {
      const { keySecret, keySecretWrappedKey } = await AppDataSource.getRepository(TenantPayoutAccountEntity).findOneByOrFail({
        tenantId: TENANT_A,
        id,
      });
      return { keySecret, keySecretWrappedKey };
    }

    async function countActivePayoutAccounts(): Promise<number> {
      return AppDataSource.getRepository(TenantPayoutAccountEntity).countBy({ tenantId: TENANT_A, isActive: true });
    }
  });

  describe('invoice', () => {
    it('#283 TC3 reopening a paid invoice keeps its approval', async () => {
      const paid = await storedInvoice(InvoiceStatus.Paid);

      expect(await invoiceRepo.reopen(TENANT_A, paid.id)).toBe(true);

      expect(await invoiceRepo.findById(TENANT_A, paid.id)).toMatchObject({
        status: InvoiceStatus.Approved,
        approvedAt: paid.approvedAt,
        approvedBy: 'approver-1',
        paidAt: null,
      });
    });

    it.each([InvoiceStatus.Draft, InvoiceStatus.Submitted, InvoiceStatus.Approved, InvoiceStatus.Rejected])(
      '#283 TC3 reopening leaves an invoice that is %s as it is',
      async (status) => {
        const invoice = await storedInvoice(status);

        expect(await invoiceRepo.reopen(TENANT_A, invoice.id)).toBe(false);
        expect(await invoiceRepo.findById(TENANT_A, invoice.id)).toEqual(invoice);
      },
    );
  });

  it('#283 the accounts are rolled back with the unit of work they are changed in', async () => {
    const earlierPayoutAccount = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
    const pending = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));

    const work = new TypeOrmUnitOfWork(AppDataSource).runInTransaction(async () => {
      await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
      await bankAccountRepo.confirm(TENANT_A, pending.id, DECISION);
      throw new Error('the audit entry was refused');
    });

    await expect(work).rejects.toThrow('the audit entry was refused');
    expect(await payoutAccountRepo.findActive(TENANT_A)).toEqual(earlierPayoutAccount);
    expect(await bankAccountRepo.findPending(TENANT_A, VENDOR_OF_A)).toEqual(pending);
  });

  it('#283 the error of an account that was not stored carries no encrypted value', async () => {
    const payoutAccount = await payoutAccountRepo.connect(payoutAccountFor(TENANT_A));
    const bankAccount = await bankAccountRepo.addPending(bankAccountFor(TENANT_A, VENDOR_OF_A));

    // The id is taken, so the database refuses both.
    const errors = [
      await payoutAccountRepo.connect(payoutAccount).catch((error: unknown) => error),
      await bankAccountRepo.addPending(bankAccount).catch((error: unknown) => error),
    ];

    for (const error of errors) {
      expect(error).toMatchObject({ message: expect.stringMatching(/was not stored: duplicate key/) });
      expect(error).not.toHaveProperty('parameters');
      expect(error).not.toHaveProperty('driverError');
    }
    expect(await payoutAccountRepo.findActive(TENANT_A)).toEqual(payoutAccount);
    expect(await bankAccountRepo.findPending(TENANT_A, VENDOR_OF_A)).toEqual(bankAccount);
  });

  describe('#283 TC4 encrypted values come back byte for byte', () => {
    it('of a payout account', async () => {
      const { id, keySecret, webhookSecret, accountNumber, ...account } = payoutAccountFor(TENANT_A);
      await payoutAccountRepo.connect({ ...account, id, keySecret, webhookSecret, accountNumber });

      expect(await payoutAccountRepo.findActive(TENANT_A)).toMatchObject({ id, keySecret, webhookSecret, accountNumber });
      expect(await payoutAccountRepo.findForWebhook(id)).toMatchObject({ id, keySecret, webhookSecret, accountNumber });
    });

    it('of a vendor bank account', async () => {
      const account = bankAccountFor(TENANT_A, VENDOR_OF_A);
      await bankAccountRepo.addPending(account);

      expect((await bankAccountRepo.findPending(TENANT_A, VENDOR_OF_A))?.accountNumber).toEqual(account.accountNumber);
    });
  });
});
