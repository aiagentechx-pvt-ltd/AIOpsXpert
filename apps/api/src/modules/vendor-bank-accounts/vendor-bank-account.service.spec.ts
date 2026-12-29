import { randomBytes } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EnvKmsClient } from '@aiopsxpert/ai';
import { AuditEngine } from '@aiopsxpert/audit';
import {
  EntityNotFoundError,
  PayoutConflictError,
  TenantContext,
  UnauthorizedError,
  ValidationError,
  VendorBankAccountStatus,
} from '@aiopsxpert/domain';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { InMemoryUnitOfWork } from '../payouts/in-memory-payout-account.test';
import { decryptValue } from '../payouts/value-encryption';
import {
  InMemoryVendorBankAccountRepository,
  OTHER_VENDOR,
  procurementRepo,
  TENANT_A,
  VENDOR,
} from './in-memory-vendor-bank-account.test';
import { VendorBankAccountService } from './vendor-bank-account.service';

const DETAILS = {
  holderName: 'Shree Traders Pvt. Ltd.',
  ifsc: 'HDFC0001234',
  accountNumber: '50100012345678',
  accountNumberAgain: '50100012345678',
};
const LAST_FOUR = '5678';
const NEW_DETAILS = { ...DETAILS, accountNumber: '998877665544', accountNumberAgain: '998877665544' };
const NEW_LAST_FOUR = '5544';

const accountRepo = new InMemoryVendorBankAccountRepository();
const auditLogRepo = new InMemoryAuditLogRepository();
const kms = new EnvKmsClient(randomBytes(32).toString('base64'));

function serviceFor(userId?: string): VendorBankAccountService {
  const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
  const tenantContext = TenantContext.create({ tenantId: TENANT_A, userId });
  const unitOfWork = new InMemoryUnitOfWork(accountRepo, auditLogRepo);
  return new VendorBankAccountService(accountRepo, procurementRepo, kms, auditService, tenantContext, unitOfWork);
}

const firstAdmin = serviceFor('first-admin');
const secondAdmin = serviceFor('second-admin');

/** Details that the first admin entered and the second one confirmed. */
async function enterAndConfirm(details = DETAILS): Promise<string> {
  const { id } = await firstAdmin.enter(VENDOR, details);
  await secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: details.accountNumber.slice(-4) });
  return id;
}

const statuses = () => accountRepo.stored.map(({ status }) => status);

describe('VendorBankAccountService', () => {
  beforeEach(() => {
    accountRepo.stored = [];
    auditLogRepo.saved.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('#288 TC1 the admin who entered the details cannot confirm them', async () => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);

    const confirming = firstAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: LAST_FOUR });

    await expect(confirming).rejects.toBeInstanceOf(ForbiddenException);
    expect(statuses()).toEqual([VendorBankAccountStatus.Pending]);
  });

  it('#288 TC2 a second admin makes the account active and replaces the earlier one', async () => {
    const earlierId = await enterAndConfirm();
    const { id } = await firstAdmin.enter(VENDOR, NEW_DETAILS);

    const confirmed = await secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: NEW_LAST_FOUR });

    expect(confirmed).toMatchObject({ id, status: 'active', accountLastFour: NEW_LAST_FOUR, decidedBy: 'second-admin' });
    expect(accountRepo.stored).toEqual([
      expect.objectContaining({ id: earlierId, status: VendorBankAccountStatus.Replaced }),
      expect.objectContaining({ id, status: VendorBankAccountStatus.Active, decidedBy: 'second-admin' }),
    ]);
    expect(await firstAdmin.find(VENDOR)).toEqual({ active: confirmed, pending: null });
  });

  it('#288 TC3 wrong last four digits do not confirm', async () => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);

    const confirming = secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: '0000' });

    await expect(confirming).rejects.toBeInstanceOf(ValidationError);
    await expect(confirming).rejects.not.toThrow(LAST_FOUR);
    expect(statuses()).toEqual([VendorBankAccountStatus.Pending]);
  });

  it('#288 TC7 a pending account never counts as the active one', async () => {
    const { id: firstId } = await firstAdmin.enter(VENDOR, DETAILS);
    expect(await firstAdmin.find(VENDOR)).toMatchObject({ active: null, pending: { id: firstId } });

    await secondAdmin.confirm({ vendorId: VENDOR, id: firstId, accountLastFour: LAST_FOUR });
    const { id: secondId } = await firstAdmin.enter(VENDOR, NEW_DETAILS);
    expect(await firstAdmin.find(VENDOR)).toMatchObject({ active: { id: firstId }, pending: { id: secondId } });
  });

  it('#288 the pending account shows no digits, and only another admin can confirm it', async () => {
    const entered = await firstAdmin.enter(VENDOR, DETAILS);

    expect(entered).toEqual({
      id: entered.id,
      holderName: DETAILS.holderName,
      ifsc: DETAILS.ifsc,
      status: 'pending',
      enteredBy: 'first-admin',
      decidedBy: undefined,
      canConfirm: false,
    });
    expect((await firstAdmin.find(VENDOR)).pending).toEqual(entered);
    expect((await secondAdmin.find(VENDOR)).pending).toEqual({ ...entered, canConfirm: true });
  });

  it('#288 the number is stored encrypted, the IFSC in capitals and a straight apostrophe as a curly one', async () => {
    await firstAdmin.enter(VENDOR, { ...DETAILS, holderName: "O'Brien's Tools", ifsc: 'hdfc0001234' });

    const [stored] = accountRepo.stored;
    expect(stored).toMatchObject({ holderName: 'O’Brien’s Tools', ifsc: 'HDFC0001234', accountLastFour: LAST_FOUR });
    expect(await decryptValue(kms, stored.accountNumber)).toBe(DETAILS.accountNumber);
  });

  it('#288 two different account numbers are refused', async () => {
    const entering = firstAdmin.enter(VENDOR, { ...DETAILS, accountNumberAgain: '50100012345679' });

    await expect(entering).rejects.toThrow('The two account numbers differ');
    expect(accountRepo.stored).toEqual([]);
  });

  it('#288 newer details reject the pending ones and leave the active ones in use', async () => {
    const activeId = await enterAndConfirm();
    await firstAdmin.enter(VENDOR, DETAILS);
    const { id: newestId } = await secondAdmin.enter(VENDOR, NEW_DETAILS);

    expect(statuses()).toEqual(['active', 'rejected', 'pending']);
    expect(await firstAdmin.find(VENDOR)).toMatchObject({
      active: { id: activeId },
      pending: { id: newestId, canConfirm: true },
    });
  });

  it.each([
    { by: 'the admin who entered it', admin: firstAdmin, decidedBy: 'first-admin' },
    { by: 'another admin', admin: secondAdmin, decidedBy: 'second-admin' },
  ])('#288 a pending account can be rejected by $by', async ({ admin, decidedBy }) => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);

    expect(await admin.reject(VENDOR, id)).toMatchObject({ id, status: 'rejected', decidedBy, canConfirm: false });
    expect(await firstAdmin.find(VENDOR)).toEqual({ active: null, pending: null });
  });

  it('#288 a decided account cannot be decided again', async () => {
    const id = await enterAndConfirm();

    const confirming = secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: LAST_FOUR });
    await expect(confirming).rejects.toBeInstanceOf(PayoutConflictError);
    await expect(secondAdmin.reject(VENDOR, id)).rejects.toBeInstanceOf(PayoutConflictError);
    expect(statuses()).toEqual([VendorBankAccountStatus.Active]);
  });

  it('#288 of two decisions at the same moment the later one is refused and not audited', async () => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);
    // The repository checks again under a lock, after the service has read the pending account.
    vi.spyOn(accountRepo, 'confirm').mockResolvedValue(false);
    vi.spyOn(accountRepo, 'reject').mockResolvedValue(false);

    const confirming = secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: LAST_FOUR });
    await expect(confirming).rejects.toBeInstanceOf(PayoutConflictError);
    await expect(secondAdmin.reject(VENDOR, id)).rejects.toBeInstanceOf(PayoutConflictError);
    expect(auditLogRepo.saved.map(({ action }) => action)).toEqual(['ENTER']);
  });

  it('#288 an account is only found under its own vendor, and an id of another form is not found', async () => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);

    await expect(secondAdmin.reject(OTHER_VENDOR, id)).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(secondAdmin.reject(VENDOR, 'no-uuid')).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(secondAdmin.find('no-uuid')).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(statuses()).toEqual([VendorBankAccountStatus.Pending]);
  });

  it('#288 the id of the vendor may be written in capitals', async () => {
    const { id } = await firstAdmin.enter(VENDOR.toUpperCase(), DETAILS);

    expect(await secondAdmin.reject(VENDOR.toUpperCase(), id)).toMatchObject({ status: 'rejected' });
    expect(accountRepo.stored[0].vendorId).toBe(VENDOR);
  });

  it('#288 entering, confirming and rejecting are audited, and only a confirmed account with its digits', async () => {
    const activeId = await enterAndConfirm();
    const { id } = await firstAdmin.enter(VENDOR, NEW_DETAILS);
    await secondAdmin.reject(VENDOR, id);

    const entries = auditLogRepo.saved.map(({ action, entityId, userId, changes }) => ({ action, entityId, userId, changes }));
    const first = { id: activeId, vendorId: VENDOR };
    const second = { id, vendorId: VENDOR };
    expect(entries).toEqual([
      { action: 'ENTER', entityId: activeId, userId: 'first-admin', changes: { new: first } },
      {
        action: 'CONFIRM',
        entityId: activeId,
        userId: 'second-admin',
        changes: { new: { ...first, accountLastFour: LAST_FOUR } },
      },
      { action: 'ENTER', entityId: id, userId: 'first-admin', changes: { new: second } },
      { action: 'REJECT', entityId: id, userId: 'second-admin', changes: { new: second } },
    ]);
    expect(auditLogRepo.saved[0]).toMatchObject({ tenantId: TENANT_A, entityType: 'VENDOR_BANK_ACCOUNT' });
  });

  it('#288 the audit entry of a confirmation names the account that it replaces', async () => {
    const activeId = await enterAndConfirm();
    const { id } = await firstAdmin.enter(VENDOR, NEW_DETAILS);

    await secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: NEW_LAST_FOUR });
    expect(auditLogRepo.saved.at(-1)?.changes).toMatchObject({ old: { id: activeId }, new: { id } });
  });

  it('#288 a change whose audit entry cannot be saved is undone', async () => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);
    vi.spyOn(auditLogRepo, 'save').mockRejectedValue(new Error('Audit row refused'));

    const confirming = secondAdmin.confirm({ vendorId: VENDOR, id, accountLastFour: LAST_FOUR });
    await expect(confirming).rejects.toThrow('Audit row refused');
    await expect(firstAdmin.enter(VENDOR, NEW_DETAILS)).rejects.toThrow('Audit row refused');
    expect(statuses()).toEqual([VendorBankAccountStatus.Pending]);
  });

  it('#288 a change without a signed-in user is refused, and nobody is offered to confirm', async () => {
    const { id } = await firstAdmin.enter(VENDOR, DETAILS);
    const nobody = serviceFor();

    await expect(nobody.enter(VENDOR, DETAILS)).rejects.toBeInstanceOf(UnauthorizedError);
    const confirming = nobody.confirm({ vendorId: VENDOR, id, accountLastFour: LAST_FOUR });
    await expect(confirming).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(nobody.reject(VENDOR, id)).rejects.toBeInstanceOf(UnauthorizedError);
    expect((await nobody.find(VENDOR)).pending?.canConfirm).toBe(false);
  });
});
