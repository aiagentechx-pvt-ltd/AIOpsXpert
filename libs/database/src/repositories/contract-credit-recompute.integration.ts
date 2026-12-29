import { ContractCreditEvent, ContractCreditModel, ContractCreditStatus, ContractCreditTrigger } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppDataSource } from '../data-source';
import { ContractCreditEventEntity } from '../entities/contract.entity';
import { TypeOrmContractCreditEventRepository } from './typeorm-contract-credit-event.repository';

/** A recalculation that must not change a credit someone has claimed. Needs DATABASE_URL to name a migrated database. */
describe('Recalculating an earned credit', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const BREACH_ENDED_AT = new Date('2026-03-02T08:00:00.000Z');
  const RECOMPUTE = { breachMinutes: 2880, creditAmount: 1000.5, computationVersion: 2 };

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
});
