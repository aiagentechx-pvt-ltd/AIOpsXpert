import { describe, expect, it } from 'vitest';
import type { AssetResponseDto, LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import { AssetOwnership, ContractCreditModel } from '@aiopsxpert/domain';
import {
  EMPTY_CREDIT_FORM,
  findChangedLinks,
  findCreditProblems,
  readCoveredAssets,
  saveLinks,
  toCreditForm,
  toCreditTerms,
} from './contract-credit-form';

const { None, ProRataHours, DailyCreditAmount, PercentOfMonthly, FixedPerBreach } = ContractCreditModel;
const COST = 1200;

const dailyForm = { creditModel: DailyCreditAmount, unitAmount: '500', capPerMonth: '', graceMinutes: '' };

function asset(id: string, ownership: AssetOwnership, ownershipContractRef?: string): AssetResponseDto {
  return { id, name: `Asset ${id}`, ownership, ownershipContractRef } as AssetResponseDto;
}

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

describe('Assets that a contract covers', () => {
  const press = asset('press', AssetOwnership.Leased, 'contract-1');
  const lathe = asset('lathe', AssetOwnership.Owned);
  const crane = asset('crane', AssetOwnership.Amc, 'contract-2');
  const assets = [press, lathe, crane];

  it('#396 TC2 only changed links are sent: none, when nothing was changed', () => {
    const covered = readCoveredAssets(assets, 'contract-1');

    expect([...covered]).toEqual([['press', 'leased']]);
    expect(findChangedLinks(assets, covered, 'contract-1')).toEqual([]);
  });

  it('#396 TC2 only changed links are sent: added, other ownership and removed', () => {
    const added = new Map([
      ['press', AssetOwnership.Leased],
      ['lathe', AssetOwnership.Rented],
    ]);

    expect(findChangedLinks(assets, added, 'contract-1')).toEqual([
      { asset: lathe, request: { ownership: 'rented', contractId: 'contract-1' } },
    ]);
    expect(findChangedLinks(assets, new Map([['press', AssetOwnership.Amc]]), 'contract-1')).toEqual([
      { asset: press, request: { ownership: 'amc', contractId: 'contract-1' } },
    ]);
    expect(findChangedLinks(assets, new Map(), 'contract-1')).toEqual([
      { asset: press, request: { ownership: 'leased', contractId: null } },
    ]);
  });

  it('#396 TC2 only changed links are sent: after one of two failed, that one', async () => {
    const covered = new Map([
      ['press', AssetOwnership.Leased],
      ['lathe', AssetOwnership.Rented],
      ['crane', AssetOwnership.Amc],
    ]);
    const links = findChangedLinks(assets, covered, 'contract-1');
    const failsForLathe = async (assetId: string, { ownership, contractId }: LinkAssetContractRequest) => {
      if (assetId === 'lathe') throw new Error('Failed to fetch');
      return asset(assetId, ownership, contractId ?? undefined);
    };

    const result = await saveLinks(assets, links, failsForLathe);

    expect(links.map((link) => link.asset.id)).toEqual(['lathe', 'crane']);
    expect(result.failures).toEqual([{ assetName: 'Asset lathe', error: new Error('Failed to fetch') }]);
    expect(findChangedLinks(result.assets, covered, 'contract-1').map((link) => link.asset.id)).toEqual(['lathe']);
  });

  it('#396 TC2 a contract that is not saved yet covers nothing', () => {
    expect(readCoveredAssets(assets, undefined).size).toBe(0);
  });
});
