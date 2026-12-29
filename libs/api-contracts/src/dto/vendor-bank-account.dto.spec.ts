// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConfirmVendorBankAccountRequest, EnterVendorBankAccountRequest } from './vendor-bank-account.dto';

const request = {
  holderName: 'Shree Traders',
  ifsc: 'HDFC0001234',
  accountNumber: '50100012345678',
  accountNumberAgain: '50100012345678',
};

async function errorsOf(body: object) {
  const errors = await validate(plainToInstance(EnterVendorBankAccountRequest, body));
  return errors.map(({ property, constraints }) => ({ property, messages: Object.values(constraints ?? {}) }));
}

describe('Vendor bank account requests (#288)', () => {
  it.each([
    { field: 'holderName', value: 'Abc' },
    { field: 'holderName', value: 'A'.repeat(120) },
    { field: 'holderName', value: "M/s O'Brien (India) - Unit_2 Pvt. Ltd." },
    { field: 'holderName', value: 'O’Brien' },
    { field: 'ifsc', value: 'hdfc0ab12cd' },
    { field: 'accountNumber', value: 'AB123' },
    { field: 'accountNumber', value: '1'.repeat(35) },
  ])('#288 a well-formed value is accepted: $field $value', async ({ field, value }) => {
    expect(await errorsOf({ ...request, [field]: value })).toEqual([]);
  });

  it.each([
    { field: 'holderName', value: undefined },
    { field: 'holderName', value: 'Ab' },
    { field: 'holderName', value: 'A'.repeat(121) },
    { field: 'holderName', value: 'Shree & Sons' },
    { field: 'holderName', value: 'श्री ट्रेडर्स' },
    { field: 'holderName', value: 'Shree Traders (India)' },
    { field: 'holderName', value: 'Shree Traders ' },
    { field: 'holderName', value: 'Shree\nTraders' },
    { field: 'holderName', value: 'Shree Traders\n' },
    { field: 'ifsc', value: 'HDFC1001234' },
    { field: 'ifsc', value: 'HDF00001234' },
    { field: 'ifsc', value: 'HDFC00012345' },
    { field: 'accountNumber', value: 50100012345678 },
    { field: 'accountNumber', value: '1234' },
    { field: 'accountNumber', value: '1'.repeat(36) },
    { field: 'accountNumber', value: '5010-0012' },
  ])('#288 TC6 a malformed name, IFSC or account number gets 400: $value', async ({ field, value }) => {
    expect(await errorsOf({ ...request, [field]: value })).toMatchObject([{ property: field }]);
  });

  it('#288 TC6 the message about a name lists the allowed characters', async () => {
    const [{ messages }] = await errorsOf({ ...request, holderName: 'Shree & Sons' });

    expect(messages).toEqual([expect.stringContaining('letters a to z, digits, spaces and ’ - _ / ( ) .')]);
  });

  it.each([{ value: '567' }, { value: '56789' }, { value: '56-8' }, { value: 5678 }])(
    '#288 the last four digits have four characters: $value',
    async ({ value }) => {
      const errors = await validate(plainToInstance(ConfirmVendorBankAccountRequest, { accountLastFour: value }));

      expect(errors).toHaveLength(1);
    },
  );
});
