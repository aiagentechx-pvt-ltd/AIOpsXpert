import {
  AssetOwnership,
  ContractCreditModel,
  ContractCreditTrigger,
  ServiceContract,
  ValidationError,
} from '@aiopsxpert/domain';

/**
 * Bumped whenever the formula changes in a way that downstream consumers must
 * track. Every persisted credit row snapshots this so historical rows remain
 * reproducible.
 */
export const CONTRACT_CREDIT_ENGINE_VERSION = 1;

/** Calendar-month average hours, used by the pro-rata model. */
export const AVG_HOURS_PER_MONTH = 730;

/** Ownership categories of an asset that can have a vendor contract, and so may earn credits from it. */
const CONTRACT_OWNERSHIPS: ReadonlySet<AssetOwnership> = new Set([
  AssetOwnership.Rented,
  AssetOwnership.Leased,
  AssetOwnership.Amc,
]);

/** Refuses a contract for an asset that the tenant owns or franchises. */
export function assertOwnershipAllowsContract(ownership: AssetOwnership): void {
  if (!CONTRACT_OWNERSHIPS.has(ownership)) {
    throw new ValidationError(`An asset with the ownership "${ownership}" cannot have a contract`);
  }
}

export class InvalidCreditConfigError extends Error {
  constructor(contractId: string, reason: string) {
    super(`Contract ${contractId} has an invalid credit configuration: ${reason}`);
    this.name = 'InvalidCreditConfigError';
  }
}

export interface ContractCreditAssetSnapshot {
  id: string;
  ownership: AssetOwnership;
  ownershipContractRef?: string;
}

export interface ContractCreditBreachInput {
  tenantId: string;
  asset: ContractCreditAssetSnapshot;
  contract: ServiceContract;
  workOrderId?: string;
  downtimeEventId?: string;
  trigger: ContractCreditTrigger;
  breachStartedAt: Date;
  breachEndedAt?: Date;
  /** Wall-clock minutes the vendor exceeded their contractual resolution SLA. */
  breachMinutes: number;
  /** Sum of credits already earned in the current billing window. */
  existingEarnedInWindow: number;
  /** Optional override used by application services for deterministic tests. */
  now?: Date;
}

export interface ContractCreditResult {
  /** True when the engine produced a non-zero credit. */
  eligible: boolean;
  /** Reason the credit was zero (for logging / observability). */
  reason?:
    | 'asset_ownership_not_eligible'
    | 'asset_contract_mismatch'
    | 'credit_model_none'
    | 'grace_period_not_exceeded'
    | 'cap_already_reached'
    | 'invalid_amount';
  creditAmount: number;
  breachMinutesAfterGrace: number;
  creditModel: ContractCreditModel;
  currencyCode: string;
  computationVersion: number;
  computedAt: Date;
  /** True when `creditCapPerMonth` clamped the otherwise-larger amount. */
  cappedByMonthly: boolean;
}

/**
 * Pure, deterministic engine that converts a vendor SLA breach into the credit
 * the tenant is owed under the contract. Has no I/O — application services
 * load the inputs and persist the result through the repository.
 *
 * See docs/architecture/contract-credit-engine.md for the full design and the
 * docs around each credit model.
 */
export class ContractCreditEngine {
  /**
   * Compute the credit owed for a single breach event.
   *
   * Idempotent for fixed inputs: same input always produces the same result,
   * so the engine is safe to call on the recompute path with extended breach
   * durations.
   */
  static computeCredit(input: ContractCreditBreachInput): ContractCreditResult {
    const {
      asset,
      contract,
      breachMinutes,
      existingEarnedInWindow,
    } = input;

    const computedAt = input.now ?? new Date();
    const currencyCode = contract.currencyCode ?? 'INR';
    const creditModel = contract.creditModel ?? ContractCreditModel.None;

    const zero = (reason: ContractCreditResult['reason']): ContractCreditResult => ({
      eligible: false,
      reason,
      creditAmount: 0,
      breachMinutesAfterGrace: 0,
      creditModel,
      currencyCode,
      computationVersion: CONTRACT_CREDIT_ENGINE_VERSION,
      computedAt,
      cappedByMonthly: false,
    });

    if (!CONTRACT_OWNERSHIPS.has(asset.ownership)) {
      return zero('asset_ownership_not_eligible');
    }

    if (!asset.ownershipContractRef || asset.ownershipContractRef !== contract.id) {
      return zero('asset_contract_mismatch');
    }

    if (creditModel === ContractCreditModel.None) {
      return zero('credit_model_none');
    }

    if (breachMinutes <= 0) {
      return zero('grace_period_not_exceeded');
    }

    const grace = contract.gracePeriodMinutes ?? 0;
    const breachMinutesAfterGrace = breachMinutes - grace;
    if (breachMinutesAfterGrace <= 0) {
      return zero('grace_period_not_exceeded');
    }

    const raw = this.formula(contract, breachMinutesAfterGrace);

    if (!Number.isFinite(raw) || raw < 0) {
      return zero('invalid_amount');
    }

    // Cap aggregation — never let a single breach push the period total over
    // `creditCapPerMonth`. Clamp the new credit, never the historical sum.
    let creditAmount = round2(raw);
    let cappedByMonthly = false;
    if (
      contract.creditCapPerMonth !== undefined &&
      contract.creditCapPerMonth !== null &&
      contract.creditCapPerMonth >= 0
    ) {
      const remaining = contract.creditCapPerMonth - existingEarnedInWindow;
      if (remaining <= 0) {
        return zero('cap_already_reached');
      }
      if (creditAmount > remaining) {
        creditAmount = round2(remaining);
        cappedByMonthly = true;
      }
    }

    return {
      eligible: true,
      creditAmount,
      breachMinutesAfterGrace,
      creditModel,
      currencyCode,
      computationVersion: CONTRACT_CREDIT_ENGINE_VERSION,
      computedAt,
      cappedByMonthly,
    };
  }

  private static formula(contract: ServiceContract, breachMinutes: number): number {
    const { creditModel, creditUnitAmount, costPerPeriod } = contract;

    switch (creditModel) {
      case ContractCreditModel.ProRataHours: {
        if (costPerPeriod === undefined || costPerPeriod === null) {
          throw new InvalidCreditConfigError(
            contract.id,
            'pro_rata_hours requires costPerPeriod',
          );
        }
        const monthlyCost = toMonthlyCost(contract);
        const hourly = monthlyCost / AVG_HOURS_PER_MONTH;
        const hours = breachMinutes / 60;
        return hourly * hours;
      }

      case ContractCreditModel.DailyCreditAmount: {
        if (!isPositiveNumber(creditUnitAmount)) {
          throw new InvalidCreditConfigError(
            contract.id,
            'daily_credit_amount requires creditUnitAmount > 0',
          );
        }
        // Partial-day breaches still earn one day's credit (ceiling).
        const days = Math.ceil(breachMinutes / (60 * 24));
        return creditUnitAmount! * days;
      }

      case ContractCreditModel.PercentOfMonthly: {
        if (!isPositiveNumber(creditUnitAmount)) {
          throw new InvalidCreditConfigError(
            contract.id,
            'percent_of_monthly requires creditUnitAmount > 0',
          );
        }
        if (costPerPeriod === undefined || costPerPeriod === null) {
          throw new InvalidCreditConfigError(
            contract.id,
            'percent_of_monthly requires costPerPeriod',
          );
        }
        const monthlyCost = toMonthlyCost(contract);
        return (creditUnitAmount! / 100) * monthlyCost;
      }

      case ContractCreditModel.FixedPerBreach: {
        if (!isPositiveNumber(creditUnitAmount)) {
          throw new InvalidCreditConfigError(
            contract.id,
            'fixed_per_breach requires creditUnitAmount > 0',
          );
        }
        return creditUnitAmount!;
      }

      case ContractCreditModel.None:
      default:
        return 0;
    }
  }
}

/** Convert any `costPeriod` to its monthly equivalent. */
function toMonthlyCost(contract: ServiceContract): number {
  const cost = contract.costPerPeriod ?? 0;
  switch (contract.costPeriod) {
    case 'annually':
      return cost / 12;
    case 'quarterly':
      return cost / 3;
    case 'monthly':
    default:
      return cost;
  }
}

function isPositiveNumber(v: number | undefined | null): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
