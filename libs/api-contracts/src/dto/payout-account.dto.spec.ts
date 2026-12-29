// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConnectPayoutAccountRequest } from './payout-account.dto';

const request = { keyId: 'rzp_test_AbC123', keySecret: 'a-key-secret', accountNumber: '7878780080310316' };

async function failedFields(body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(ConnectPayoutAccountRequest, body));
  return errors.map((error) => error.property);
}

describe('Connect payout account request (#287)', () => {
  it.each([request, { ...request, keyId: 'rzp_live_AbC123' }, { ...request, accountNumber: 'AB123' }])(
    '#287 a well-formed account is accepted: $keyId, $accountNumber',
    async (body) => {
      expect(await failedFields(body)).toEqual([]);
    },
  );

  it.each([
    { field: 'keyId', value: undefined },
    { field: 'keyId', value: 'AbC123' },
    { field: 'keyId', value: 'rzp_other_AbC123' },
    { field: 'keySecret', value: '' },
    { field: 'keySecret', value: 'two words' },
    { field: 'keySecret', value: 'x'.repeat(256) },
    { field: 'accountNumber', value: 7878780080310 },
    { field: 'accountNumber', value: '1234' },
    { field: 'accountNumber', value: '7878-7800' },
    { field: 'accountNumber', value: '1'.repeat(36) },
  ])('#287 a missing or malformed field is refused: $field $value', async ({ field, value }) => {
    expect(await failedFields({ ...request, [field]: value })).toEqual([field]);
  });
});
