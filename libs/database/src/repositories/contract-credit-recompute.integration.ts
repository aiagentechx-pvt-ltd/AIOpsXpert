import { ContractCreditEvent, ContractCreditModel, ContractCreditStatus, ContractCreditTrigger } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppDataSource } from '../data-source';
import { ContractCreditEventEntity } from '../entities/contract.entity';
import { TypeOrmContractCreditEventRepository } from './typeorm-contract-credit-event.repository';

/** A recalculation and a change of status must not undo each other. Needs DATABASE_URL to name a migrated database. */
describe('Changing a stored credit', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const BREACH_ENDED_AT = new Date('2026-03-02T08:00:00.000Z');
  const RECOMPUTE = { breachMinutes: 2880, creditAmount: 1000.5, computationVersion: 2 };
  const CLAIM = {
    status: ContractCreditStatus.Claimed,
    claimedBy: uuidv4(),
    claimedAt: new Date('2026-03-03T09:00:00.000Z'),
  };

  let creditRepo: TypeOrmContractCreditEventRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    creditRepo = new TypeOrmContractCreditEventRepository(AppDataSource.getRepository(ContractCreditEventEntity));
  });

  afterEach(async () => {
    await AppDataSource.getRepository(ContractCreditEventEntity).delete({ tenantId: TENANT_A });
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  function storedCredit(status: ContractCreditStatus): Promise<ContractCreditEvent> {
    return creditRepo.create({
      tenantId: TENANT_A,
      contractId: uuidv4(),
      assetId: uuidv4(),
      workOrderId: uuidv4(),
      trigger: ContractCreditTrigger.SlaBreached,
      breachStartedAt: new Date('2026-03-01T08:00:00.000Z'),
      breachEndedAt: BREACH_ENDED_AT,
      breachMinutes: 1440,
      creditModel: ContractCreditModel.DailyCreditAmount,
      creditAmount: 500,
      currencyCode: 'INR',
      status,
      computationVersion: 1,
    });
  }

  it('#421 TC1 only an earned credit of the tenant is saved', async () => {
    const credit = await storedCredit(ContractCreditStatus.Earned);

    const saved = await creditRepo.updateEarnedForRecompute(TENANT_A, credit.id, RECOMPUTE);

    // The recalculation names no end of the breach, so the stored one stays.
    expect(saved).toMatchObject({
      ...RECOMPUTE,
      id: credit.id,
      status: ContractCreditStatus.Earned,
      breachEndedAt: BREACH_ENDED_AT,
    });
    expect(saved?.recomputedAt).toBeInstanceOf(Date);
    expect(await creditRepo.findById(TENANT_A, credit.id)).toEqual(saved);
  });

  it.each([
    ContractCreditStatus.Claimed,
    ContractCreditStatus.AppliedToInvoice,
    ContractCreditStatus.Disputed,
    ContractCreditStatus.Void,
  ])('#421 TC1 a credit with another status is left alone: %s', async (status) => {
    const { id } = await storedCredit(status);
    const before = await creditRepo.findById(TENANT_A, id);

    expect(await creditRepo.updateEarnedForRecompute(TENANT_A, id, RECOMPUTE)).toBeNull();

    expect(await creditRepo.findById(TENANT_A, id)).toEqual(before);
  });

  it("#421 TC1 another tenant's credit is left alone", async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);
    const before = await creditRepo.findById(TENANT_A, id);

    expect(await creditRepo.updateEarnedForRecompute(TENANT_B, id, RECOMPUTE)).toBeNull();

    expect(await creditRepo.findById(TENANT_A, id)).toEqual(before);
  });

  it('#421 TC1 a deleted credit is left alone', async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);
    const entityRepo = AppDataSource.getRepository(ContractCreditEventEntity);
    await entityRepo.update({ id }, { isDeleted: true });

    expect(await creditRepo.updateEarnedForRecompute(TENANT_A, id, RECOMPUTE)).toBeNull();

    expect(Number((await entityRepo.findOneByOrFail({ id })).creditAmount)).toBe(500);
  });

  it('#478 TC1 a change of status keeps the newest amount: recalculated after it was read', async () => {
    const credit = await storedCredit(ContractCreditStatus.Earned);
    await creditRepo.updateEarnedForRecompute(TENANT_A, credit.id, RECOMPUTE);

    const claimed = await creditRepo.updateStatus(TENANT_A, { id: credit.id, expectedStatus: credit.status }, CLAIM);

    expect(claimed).toMatchObject({ ...RECOMPUTE, ...CLAIM });
    expect(await creditRepo.findById(TENANT_A, credit.id)).toEqual(claimed);
  });

  /** Starts a change while another one, not yet committed, holds the row. Returns what the waiting change answers. */
  async function changeWhileRowIsHeld(
    id: string,
    heldChanges: Partial<ContractCreditEvent>,
    change: () => Promise<ContractCreditEvent | null>,
  ): Promise<ContractCreditEvent | null> {
    // In an object, because a transaction that returned the promise itself would wait for it.
    const { waiting } = await AppDataSource.transaction(async (manager) => {
      await manager.update(ContractCreditEventEntity, { id }, heldChanges);
      const started = change();
      await vi.waitFor(async () => expect(await countWaitingForCredits()).toBeGreaterThan(0));
      return { waiting: started };
    });
    return waiting;
  }

  /** Other test files run at the same time, so this can also count one of their connections. */
  async function countWaitingForCredits(): Promise<number> {
    const rows = await AppDataSource.query(
      `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'
         AND query LIKE '%contract_credit_event%'`,
    );
    return rows.length;
  }

  it('#478 TC1 a change of status keeps the newest amount: recalculated at the same moment', async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);

    const claimed = await changeWhileRowIsHeld(id, RECOMPUTE, () =>
      creditRepo.updateStatus(TENANT_A, { id, expectedStatus: ContractCreditStatus.Earned }, CLAIM),
    );

    expect(claimed).toMatchObject({ ...RECOMPUTE, ...CLAIM });
  });

  it('#478 TC1 a manual recalculation keeps a claim of the same moment', async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);

    const recomputed = await changeWhileRowIsHeld(id, CLAIM, () => creditRepo.updateForRecompute(TENANT_A, id, RECOMPUTE));

    expect(recomputed).toMatchObject({ ...RECOMPUTE, ...CLAIM });
  });

  it("#478 TC2 a manual recalculation leaves another tenant's credit alone", async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);
    const before = await creditRepo.findById(TENANT_A, id);

    await expect(creditRepo.updateForRecompute(TENANT_B, id, RECOMPUTE)).rejects.toThrow('not found');

    expect(await creditRepo.findById(TENANT_A, id)).toEqual(before);
  });

  it("#478 TC2 only the expected status of the tenant's credit is changed: two claims at once", async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);

    const claims = await Promise.all(
      [uuidv4(), uuidv4()].map((claimedBy) =>
        creditRepo.updateStatus(TENANT_A, { id, expectedStatus: ContractCreditStatus.Earned }, { ...CLAIM, claimedBy }),
      ),
    );

    const stored = claims.filter((claim) => claim !== null);
    expect(stored).toHaveLength(1);
    expect(await creditRepo.findById(TENANT_A, id)).toEqual(stored[0]);
  });

  it.each([
    { refused: 'another status', tenantId: TENANT_A, expectedStatus: ContractCreditStatus.Disputed },
    { refused: 'another tenant', tenantId: TENANT_B, expectedStatus: ContractCreditStatus.Earned },
  ])(
    "#478 TC2 only the expected status of the tenant's credit is changed: not for $refused",
    async ({ tenantId, expectedStatus }) => {
      const { id } = await storedCredit(ContractCreditStatus.Earned);
      const before = await creditRepo.findById(TENANT_A, id);

      expect(await creditRepo.updateStatus(tenantId, { id, expectedStatus }, CLAIM)).toBeNull();

      expect(await creditRepo.findById(TENANT_A, id)).toEqual(before);
    },
  );

  it("#478 TC2 only the expected status of the tenant's credit is changed: not when it is deleted", async () => {
    const { id } = await storedCredit(ContractCreditStatus.Earned);
    const entityRepo = AppDataSource.getRepository(ContractCreditEventEntity);
    await entityRepo.update({ id }, { isDeleted: true });

    expect(await creditRepo.updateStatus(TENANT_A, { id, expectedStatus: ContractCreditStatus.Earned }, CLAIM)).toBeNull();

    expect((await entityRepo.findOneByOrFail({ id })).status).toBe(ContractCreditStatus.Earned);
  });
});
