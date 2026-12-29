// The request classes in api-contracts read decorator metadata when they load.
import 'reflect-metadata';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import { ConnectPayoutAccountRequest } from '@aiopsxpert/api-contracts';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import si from '../locales/si.json';
import te from '../locales/te.json';
import { findWrongFields, readRefusal, trimAccount, webhookAddress } from './payout-account-form';

const VALID_ACCOUNT = { keyId: 'rzp_test_AbC123', keySecret: 'typed-value', accountNumber: '7878780080014321' };

/** The fields the API itself would refuse. */
function fieldsRefusedByApi(account: typeof VALID_ACCOUNT): string[] {
  return validateSync(Object.assign(new ConnectPayoutAccountRequest(), account)).map((error) => error.property);
}

describe('Payout account form', () => {
  it.each([
    {
      field: 'keyId',
      wrongValues: ['', 'AbC123', 'rzp_prod_AbC123', 'rzp_test_', 'rzp_test_Ab-C', `rzp_live_${'a'.repeat(65)}`],
    },
    { field: 'keySecret', wrongValues: ['', 'two words', 's'.repeat(256)] },
    { field: 'accountNumber', wrongValues: ['', '1234', '7878 7800', '7878-7800', '1'.repeat(36)] },
  ])('#291 TC1 the form names each wrong field: $field', ({ field, wrongValues }) => {
    for (const wrongValue of wrongValues) {
      const account = { ...VALID_ACCOUNT, [field]: wrongValue };

      expect(findWrongFields(account), `"${wrongValue}"`).toEqual([field]);
      expect(fieldsRefusedByApi(account), `"${wrongValue}"`).toEqual([field]);
    }
  });

  it('#291 TC1 an empty form names every field', () => {
    expect(findWrongFields({ keyId: '', keySecret: '', accountNumber: '' })).toEqual(['keyId', 'keySecret', 'accountNumber']);
  });

  it.each([
    { name: 'a test key', account: VALID_ACCOUNT },
    { name: 'a live key', account: { ...VALID_ACCOUNT, keyId: 'rzp_live_AbC123' } },
    {
      name: 'the longest values',
      account: { keyId: `rzp_test_${'a'.repeat(64)}`, keySecret: 's'.repeat(255), accountNumber: '1'.repeat(35) },
    },
  ])('#291 the form accepts what the API accepts: $name', ({ account }) => {
    expect(findWrongFields(account)).toEqual([]);
    expect(fieldsRefusedByApi(account)).toEqual([]);
  });

  it('#291 spaces around a pasted value are left out', () => {
    const pasted = { keyId: ' rzp_test_AbC123 ', keySecret: '\ttyped-value\n', accountNumber: ' 7878780080014321' };

    expect(trimAccount(pasted)).toEqual(VALID_ACCOUNT);
  });

  it.each([
    { status: 400, intlCode: 'ERROR_VALIDATION' },
    { status: 401, intlCode: 'ERROR_UNAUTHORIZED' },
    { status: 403, intlCode: 'ERROR_FORBIDDEN' },
    { status: 404, intlCode: 'ERROR_NOT_FOUND' },
    { status: 409, intlCode: 'ERROR_PAYOUT_CONFLICT' },
    { status: 502, intlCode: 'ERROR_GATEWAY' },
  ])('#291 TC3 a refusal by the API shows its own message: $intlCode', ({ status, intlCode }) => {
    expect(readRefusal(new ApiRequestError('The reason', status, intlCode))).toBe('The reason');
  });

  it.each([
    { name: 'a proxy answers 502', error: new ApiRequestError('Request failed with status 502', 502) },
    { name: 'the API fails', error: new ApiRequestError('Internal server error', 500, 'ERROR_INTERNAL') },
    { name: 'the connection is lost', error: new TypeError('Failed to fetch') },
  ])('#291 no refusal is reported when $name, because the change may have been saved', ({ error }) => {
    expect(readRefusal(error)).toBeNull();
  });

  it.each(['https://api.example.com/api/v1', 'https://api.example.com/api/v1/'])(
    '#291 the webhook address is the full address under %s',
    (apiBaseUrl) => {
      expect(webhookAddress(apiBaseUrl, '/payouts/webhook/razorpay/account-1')).toBe(
        'https://api.example.com/api/v1/payouts/webhook/razorpay/account-1',
      );
    },
  );

  it.each(Object.entries({ bn, es, fr, hi, si, te }))(
    '#291 every text of the screen exists in language "%s"',
    (_language, texts) => {
      expect(Object.keys(texts.payoutAccount).sort()).toEqual(Object.keys(en.payoutAccount).sort());
    },
  );
});
