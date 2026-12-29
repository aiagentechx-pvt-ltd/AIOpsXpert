import { describe, expect, it } from 'vitest';
import { ContractCreditModel, ValidationError, type ServiceContract } from '@aiopsxpert/domain';
import { assertContractTermsAreValid } from './contract-terms.rules';

const CONTRACT = {
  startDate: new Date('2026-01-01'),
  endDate: new Date('2026-12-31'),
  creditModel: ContractCreditModel.PercentOfMonthly,
  creditUnitAmount: 5,
} as ServiceContract;

describe('Terms of a service contract', () => {
  it.each([
    { terms: 'a percentage of 100', change: { creditUnitAmount: 100 } },
    { terms: 'an end on the first day', change: { endDate: CONTRACT.startDate } },
    { terms: 'an amount of 500 per day', change: { creditModel: ContractCreditModel.DailyCreditAmount, creditUnitAmount: 500 } },
  ])('#543 $terms is valid', ({ change }) => {
    expect(() => assertContractTermsAreValid({ ...CONTRACT, ...change })).not.toThrow();
  });

  it.each([
    { terms: 'a percentage of 100.01', change: { creditUnitAmount: 100.01 }, field: 'creditUnitAmount' },
    { terms: 'a percentage of 0', change: { creditUnitAmount: 0 }, field: 'creditUnitAmount' },
    { terms: 'no percentage', change: { creditUnitAmount: undefined }, field: 'creditUnitAmount' },
    { terms: 'an end before the start', change: { endDate: new Date('2025-12-31') }, field: 'endDate' },
  ])('#543 $terms is refused, and the field is named', ({ change, field }) => {
    const check = () => assertContractTermsAreValid({ ...CONTRACT, ...change });

    expect(check).toThrow(ValidationError);
    expect(check).toThrow(field);
  });
});
