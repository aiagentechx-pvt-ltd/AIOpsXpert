import { ContractCreditModel, ValidationError, type ServiceContract } from '@aiopsxpert/domain';

const MAX_PERCENTAGE = 100;

/** Checks the terms that belong together, before a contract is saved. Dates are both `Date` or both YYYY-MM-DD text. */
export function assertContractTermsAreValid(contract: ServiceContract): void {
  const { startDate, endDate, creditModel, creditUnitAmount } = contract;
  if (endDate < startDate) throw new ValidationError(`endDate ${endDate} is before startDate ${startDate}`);

  if (creditModel !== ContractCreditModel.PercentOfMonthly) return;
  const percentage = creditUnitAmount ?? 0;
  if (percentage <= 0 || percentage > MAX_PERCENTAGE) {
    throw new ValidationError(
      `creditUnitAmount ${creditUnitAmount} must be above 0 and at most ${MAX_PERCENTAGE} when creditModel is ${creditModel}`,
    );
  }
}
