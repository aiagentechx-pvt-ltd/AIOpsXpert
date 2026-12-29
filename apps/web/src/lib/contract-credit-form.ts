import { ContractCreditModel } from '@aiopsxpert/domain';

/** How a late repair earns a credit. The numbers are the text that was typed. */
export interface ContractCreditForm {
  creditModel: ContractCreditModel;
  unitAmount: string;
  capPerMonth: string;
  graceMinutes: string;
}

export type CreditField = keyof ContractCreditForm;

export const EMPTY_CREDIT_FORM: ContractCreditForm = {
  creditModel: ContractCreditModel.None,
  unitAmount: '',
  capPerMonth: '',
  graceMinutes: '',
};

/** The credit terms as the API sends and takes them. `null` clears a field; the API keeps one that is left out. */
export interface CreditTerms {
  creditModel: ContractCreditModel;
  creditUnitAmount?: number | null;
  creditCapPerMonth?: number | null;
  gracePeriodMinutes?: number | null;
}

const NO_CREDIT: CreditTerms = {
  creditModel: ContractCreditModel.None,
  creditUnitAmount: null,
  creditCapPerMonth: null,
  gracePeriodMinutes: null,
};

// What each model needs is decided in libs/billing/src/contract-credit.engine.ts. Change both together.
const AMOUNT_MODELS = [
  ContractCreditModel.DailyCreditAmount,
  ContractCreditModel.PercentOfMonthly,
  ContractCreditModel.FixedPerBreach,
];

const COST_MODELS = [ContractCreditModel.ProRataHours, ContractCreditModel.PercentOfMonthly];

/** What the database holds: 12 digits and two decimals. It would store 0.001 as 0. */
const AMOUNT = /^\d{1,12}$|^\d{1,12}\.\d{1,2}$/;
/** Nine digits, because the database column ends at 2147483647. */
const WHOLE_NUMBER = /^\d{1,9}$/;

/** `pro_rata_hours` works the credit out from the contract's cost and the late hours, so it needs no amount. */
export function needsUnitAmount(model: ContractCreditModel): boolean {
  return AMOUNT_MODELS.includes(model);
}

export function toCreditForm(contract: CreditTerms): ContractCreditForm {
  return {
    creditModel: contract.creditModel,
    unitAmount: toText(contract.creditUnitAmount),
    capPerMonth: toText(contract.creditCapPerMonth),
    graceMinutes: toText(contract.gracePeriodMinutes),
  };
}

/** The fields that cannot be saved as they are. */
export function findCreditProblems(form: ContractCreditForm, costPerPeriod: number): CreditField[] {
  // Without a credit the other fields are hidden, so what is left in them does not count.
  if (form.creditModel === ContractCreditModel.None) return [];
  const problems: CreditField[] = [];
  if (COST_MODELS.includes(form.creditModel) && costPerPeriod <= 0) problems.push('creditModel');
  if (needsUnitAmount(form.creditModel) && !isPositiveAmount(form.unitAmount)) problems.push('unitAmount');
  if (!isEmptyOr(AMOUNT, form.capPerMonth)) problems.push('capPerMonth');
  if (!isEmptyOr(WHOLE_NUMBER, form.graceMinutes)) problems.push('graceMinutes');
  return problems;
}

/** Call it for a form without problems. */
export function toCreditTerms(form: ContractCreditForm): CreditTerms {
  if (form.creditModel === ContractCreditModel.None) return NO_CREDIT;
  return {
    creditModel: form.creditModel,
    creditUnitAmount: needsUnitAmount(form.creditModel) ? toNumber(form.unitAmount) : null,
    creditCapPerMonth: toNumber(form.capPerMonth),
    gracePeriodMinutes: toNumber(form.graceMinutes),
  };
}

function isPositiveAmount(text: string): boolean {
  return AMOUNT.test(text.trim()) && Number(text) > 0;
}

function isEmptyOr(pattern: RegExp, text: string): boolean {
  return text.trim() === '' || pattern.test(text.trim());
}

function toNumber(text: string): number | null {
  return text.trim() === '' ? null : Number(text);
}

function toText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}
