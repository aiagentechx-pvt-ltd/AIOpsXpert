import { describe, expect, it } from 'vitest';
import { ContractCreditModel } from '@aiopsxpert/domain';
import { EMPTY_CREDIT_FORM, findCreditProblems, toCreditForm, toCreditTerms } from './contract-credit-form';

const { None, ProRataHours, DailyCreditAmount, PercentOfMonthly, FixedPerBreach } = ContractCreditModel;
const COST = 1200;

const dailyForm = { creditModel: DailyCreditAmount, unitAmount: '500', capPerMonth: '', graceMinutes: '' };

describe('Credit terms of a contract', () => {
  it.each(['', ' ', '0', '-5', '0.001', '1e3', '9999999999999', 'abc'])(
    '#396 TC1 a credit model needs its amount: "%s" is refused',
    (unitAmount) => {
      for (const creditModel of [DailyCreditAmount, PercentOfMonthly, FixedPerBreach]) {
        expect(findCreditProblems({ ...dailyForm, creditModel, unitAmount }, COST)).toEqual(['unitAmount']);
      }
    },
  );

  it.each(['0.01', '500', ' 12.5 '])('#396 TC1 a credit model needs its amount: "%s" is accepted', (unitAmount) => {
    expect(findCreditProblems({ ...dailyForm, unitAmount }, COST)).toEqual([]);
  });

  it.each([None, ProRataHours])('#396 TC1 the model "%s" ignores what is left in the amount', (creditModel) => {
    expect(findCreditProblems({ ...dailyForm, creditModel, unitAmount: '-5' }, COST)).toEqual([]);
    expect(toCreditTerms({ ...dailyForm, creditModel })).toMatchObject({ creditModel, creditUnitAmount: null });
  });

  it('#396 without a credit the hidden fields neither stop the save nor are sent', () => {
    const form = { creditModel: None, unitAmount: 'abc', capPerMonth: '-1', graceMinutes: '5' };

    expect(findCreditProblems(form, COST)).toEqual([]);
    expect(toCreditTerms(form)).toEqual({
      creditModel: 'none',
      creditUnitAmount: null,
      creditCapPerMonth: null,
      gracePeriodMinutes: null,
    });
  });

  it('#396 the cap and the grace period may be empty or 0, but not negative', () => {
    expect(findCreditProblems({ ...dailyForm, capPerMonth: '0', graceMinutes: '0' }, COST)).toEqual([]);
    expect(findCreditProblems({ ...dailyForm, capPerMonth: '-1', graceMinutes: '1.5' }, COST)).toEqual([
      'capPerMonth',
      'graceMinutes',
    ]);
  });

  it('#396 a credit that is a part of the cost needs a cost', () => {
    expect(findCreditProblems({ ...dailyForm, creditModel: ProRataHours }, 0)).toEqual(['creditModel']);
    expect(findCreditProblems({ ...dailyForm, creditModel: PercentOfMonthly }, 0)).toEqual(['creditModel']);
    expect(findCreditProblems(dailyForm, 0)).toEqual([]);
  });

  it('#396 an emptied field is sent as null, so that the API clears it', () => {
    expect(toCreditTerms(dailyForm)).toEqual({
      creditModel: 'daily_credit_amount',
      creditUnitAmount: 500,
      creditCapPerMonth: null,
      gracePeriodMinutes: null,
    });
  });

  it('#396 a saved contract is shown as it was typed', () => {
    const terms = { creditModel: FixedPerBreach, creditUnitAmount: 250.5, creditCapPerMonth: 0, gracePeriodMinutes: 30 };

    expect(toCreditForm(terms)).toEqual({
      creditModel: 'fixed_per_breach',
      unitAmount: '250.5',
      capPerMonth: '0',
      graceMinutes: '30',
    });
    expect(toCreditForm({ creditModel: None, gracePeriodMinutes: null })).toEqual(EMPTY_CREDIT_FORM);
  });
});
