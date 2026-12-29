import { describe, it, expect } from 'vitest';
import {
  AssetOwnership,
  ContractCoverageType,
  ContractCreditModel,
  ContractCreditTrigger,
  ServiceContract,
  ServiceContractType,
  ValidationError,
} from '@aiopsxpert/domain';
import {
  ContractCreditEngine,
  CONTRACT_CREDIT_ENGINE_VERSION,
  AVG_HOURS_PER_MONTH,
  assertOwnershipAllowsContract,
  InvalidCreditConfigError,
  type ContractCreditAssetSnapshot,
  type ContractCreditBreachInput,
} from './contract-credit.engine';

const TENANT = 't-1';
const CONTRACT_ID = 'ctr-1';
const ASSET_ID = 'asset-1';
const WO_ID = 'wo-1';

function makeContract(overrides: Partial<ServiceContract> = {}): ServiceContract {
  return {
    id: CONTRACT_ID,
    tenantId: TENANT,
    vendorId: 'vendor-1',
    contractType: ServiceContractType.Amc,
    contractNumber: 'CTR-2026-001',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-12-31'),
    coverageType: ContractCoverageType.PartsAndLabor,
    responseSlaMinutes: 240,
    resolutionSlaMinutes: 1440,
    currencyCode: 'INR',
    costPerPeriod: 60_000,
    costPeriod: 'monthly',
    autoRenew: false,
    isActive: true,
    creditModel: ContractCreditModel.ProRataHours,
    ...overrides,
  };
}

function makeAsset(overrides: Partial<ContractCreditAssetSnapshot> = {}): ContractCreditAssetSnapshot {
  return {
    id: ASSET_ID,
    ownership: AssetOwnership.Amc,
    ownershipContractRef: CONTRACT_ID,
    ...overrides,
  };
}

function makeInput(overrides: Partial<ContractCreditBreachInput> = {}): ContractCreditBreachInput {
  return {
    tenantId: TENANT,
    asset: makeAsset(),
    contract: makeContract(),
    workOrderId: WO_ID,
    trigger: ContractCreditTrigger.SlaBreached,
    breachStartedAt: new Date('2026-05-22T08:00:00Z'),
    breachEndedAt: new Date('2026-05-22T14:00:00Z'),
    breachMinutes: 360, // 6 hours
    existingEarnedInWindow: 0,
    now: new Date('2026-05-22T14:00:00Z'),
    ...overrides,
  };
}

describe('ContractCreditEngine.computeCredit', () => {
  describe('eligibility gates', () => {
    it('returns ineligible when asset is owned outright', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({ asset: makeAsset({ ownership: AssetOwnership.Owned }) }),
      );
      expect(result.eligible).toBe(false);
      expect(result.reason).toBe('asset_ownership_not_eligible');
      expect(result.creditAmount).toBe(0);
    });

    it('returns ineligible when asset.ownershipContractRef does not match the contract', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({ asset: makeAsset({ ownershipContractRef: 'some-other-ctr' }) }),
      );
      expect(result.eligible).toBe(false);
      expect(result.reason).toBe('asset_contract_mismatch');
    });

    it("returns ineligible when contract creditModel is 'none'", () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({ contract: makeContract({ creditModel: ContractCreditModel.None }) }),
      );
      expect(result.eligible).toBe(false);
      expect(result.reason).toBe('credit_model_none');
    });

    it('returns ineligible when breachMinutes is zero', () => {
      const result = ContractCreditEngine.computeCredit(makeInput({ breachMinutes: 0 }));
      expect(result.eligible).toBe(false);
      expect(result.reason).toBe('grace_period_not_exceeded');
    });

    it('returns ineligible when breach exactly equals grace period (strict >)', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 60,
          contract: makeContract({ gracePeriodMinutes: 60 }),
        }),
      );
      expect(result.eligible).toBe(false);
      expect(result.reason).toBe('grace_period_not_exceeded');
    });

    it('accepts rented and leased ownership too', () => {
      const rented = ContractCreditEngine.computeCredit(
        makeInput({ asset: makeAsset({ ownership: AssetOwnership.Rented }) }),
      );
      const leased = ContractCreditEngine.computeCredit(
        makeInput({ asset: makeAsset({ ownership: AssetOwnership.Leased }) }),
      );
      expect(rented.eligible).toBe(true);
      expect(leased.eligible).toBe(true);
    });
  });

  describe('pro_rata_hours model', () => {
    it('computes hourly rate from monthly cost / AVG_HOURS_PER_MONTH', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 360, // 6h
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 73_000,
            costPeriod: 'monthly',
          }),
        }),
      );
      // 73000 / 730 = ₹100/hour × 6h = ₹600
      expect(result.eligible).toBe(true);
      expect(result.creditAmount).toBe(600);
      expect(result.breachMinutesAfterGrace).toBe(360);
    });

    it('normalises annual cost to monthly equivalent', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 60, // 1h
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 8_760, // ₹730/month equivalent
            costPeriod: 'annually',
          }),
        }),
      );
      // monthly = 8760/12 = 730; hourly = 730/730 = 1; × 1h = ₹1
      expect(result.creditAmount).toBe(1);
    });

    it('applies grace period to the breach duration', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 360, // 6h raw
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            gracePeriodMinutes: 60,
            costPerPeriod: 73_000,
          }),
        }),
      );
      // 5h effective × ₹100 = ₹500
      expect(result.creditAmount).toBe(500);
      expect(result.breachMinutesAfterGrace).toBe(300);
    });

    it('throws InvalidCreditConfigError if costPerPeriod is missing', () => {
      expect(() =>
        ContractCreditEngine.computeCredit(
          makeInput({
            contract: makeContract({
              creditModel: ContractCreditModel.ProRataHours,
              costPerPeriod: undefined,
            }),
          }),
        ),
      ).toThrow(InvalidCreditConfigError);
    });
  });

  describe('daily_credit_amount model', () => {
    it('ceilings partial-day breaches to the next full day', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 25 * 60, // 25h → 2 days (ceiling)
          contract: makeContract({
            creditModel: ContractCreditModel.DailyCreditAmount,
            creditUnitAmount: 500,
          }),
        }),
      );
      expect(result.creditAmount).toBe(1000);
    });

    it('produces a single day of credit for a sub-24h breach', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 30,
          contract: makeContract({
            creditModel: ContractCreditModel.DailyCreditAmount,
            creditUnitAmount: 500,
          }),
        }),
      );
      expect(result.creditAmount).toBe(500);
    });

    it('throws when creditUnitAmount is missing or zero', () => {
      expect(() =>
        ContractCreditEngine.computeCredit(
          makeInput({
            contract: makeContract({
              creditModel: ContractCreditModel.DailyCreditAmount,
              creditUnitAmount: 0,
            }),
          }),
        ),
      ).toThrow(InvalidCreditConfigError);
    });
  });

  describe('percent_of_monthly model', () => {
    it('produces a fixed percentage of monthly cost, regardless of breach duration', () => {
      const shortBreach = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 90,
          contract: makeContract({
            creditModel: ContractCreditModel.PercentOfMonthly,
            creditUnitAmount: 5, // 5%
            costPerPeriod: 60_000,
          }),
        }),
      );
      const longBreach = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 9_000,
          contract: makeContract({
            creditModel: ContractCreditModel.PercentOfMonthly,
            creditUnitAmount: 5,
            costPerPeriod: 60_000,
          }),
        }),
      );
      // 5% of 60000 = 3000, identical for any breach length (above grace).
      expect(shortBreach.creditAmount).toBe(3000);
      expect(longBreach.creditAmount).toBe(3000);
    });
  });

  describe('fixed_per_breach model', () => {
    it('returns the flat unit amount once per breach event', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          contract: makeContract({
            creditModel: ContractCreditModel.FixedPerBreach,
            creditUnitAmount: 2500,
          }),
        }),
      );
      expect(result.creditAmount).toBe(2500);
    });
  });

  describe('monthly cap', () => {
    it('clamps the credit so total earned stays at the cap', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 360, // would otherwise earn ₹600
          existingEarnedInWindow: 4800,
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 73_000,
            creditCapPerMonth: 5000,
          }),
        }),
      );
      expect(result.eligible).toBe(true);
      expect(result.creditAmount).toBe(200);
      expect(result.cappedByMonthly).toBe(true);
    });

    it('returns cap_already_reached when the cap is fully consumed', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          existingEarnedInWindow: 5000,
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 73_000,
            creditCapPerMonth: 5000,
          }),
        }),
      );
      expect(result.eligible).toBe(false);
      expect(result.reason).toBe('cap_already_reached');
      expect(result.creditAmount).toBe(0);
    });

    it('does not flag cappedByMonthly when amount is below the remaining headroom', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 60, // ₹100
          existingEarnedInWindow: 2000,
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 73_000,
            creditCapPerMonth: 5000,
          }),
        }),
      );
      expect(result.cappedByMonthly).toBe(false);
      expect(result.creditAmount).toBe(100);
    });
  });

  describe('result envelope', () => {
    it('stamps the engine version and currency on every result', () => {
      const result = ContractCreditEngine.computeCredit(makeInput());
      expect(result.computationVersion).toBe(CONTRACT_CREDIT_ENGINE_VERSION);
      expect(result.currencyCode).toBe('INR');
    });

    it('defaults currencyCode to INR when contract leaves it unset', () => {
      const result = ContractCreditEngine.computeCredit(
        makeInput({ contract: makeContract({ currencyCode: undefined }) }),
      );
      expect(result.currencyCode).toBe('INR');
    });

    it('exposes AVG_HOURS_PER_MONTH as a documented constant', () => {
      expect(AVG_HOURS_PER_MONTH).toBe(730);
    });
  });

  describe('idempotency / recompute path', () => {
    it('produces the same credit for identical inputs (deterministic)', () => {
      const input = makeInput({ now: new Date('2026-05-22T14:00:00Z') });
      const a = ContractCreditEngine.computeCredit(input);
      const b = ContractCreditEngine.computeCredit(input);
      expect(a).toEqual(b);
    });

    it('produces a larger credit when breach extends (recompute case)', () => {
      const before = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 180,
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 73_000,
          }),
        }),
      );
      const after = ContractCreditEngine.computeCredit(
        makeInput({
          breachMinutes: 360,
          contract: makeContract({
            creditModel: ContractCreditModel.ProRataHours,
            costPerPeriod: 73_000,
          }),
        }),
      );
      expect(after.creditAmount).toBe(600);
      expect(before.creditAmount).toBe(300);
    });
  });
});

describe('assertOwnershipAllowsContract', () => {
  it.each([AssetOwnership.Rented, AssetOwnership.Leased, AssetOwnership.Amc])('#395 allows a contract for %s', (ownership) => {
    expect(() => assertOwnershipAllowsContract(ownership)).not.toThrow();
  });

  it.each([AssetOwnership.Owned, AssetOwnership.Franchised])('#395 refuses a contract for %s', (ownership) => {
    expect(() => assertOwnershipAllowsContract(ownership)).toThrow(ValidationError);
  });
});
