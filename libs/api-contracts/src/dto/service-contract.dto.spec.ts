// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateServiceContractRequest, UpdateServiceContractRequest } from './service-contract.dto';

const REQUIRED = {
  contractNumber: 'AMC-7',
  contractType: 'amc',
  vendorId: '4be0643f-1d98-473b-97cd-ca98a65347dd',
  coverageType: 'full',
  startDate: '2026-01-01',
  endDate: '2026-12-31',
};
const REQUIRED_FIELDS = Object.keys(REQUIRED);
const CLEARABLE_FIELDS = [
  'assetId',
  'assetCategoryId',
  'responseSlaMinutes',
  'resolutionSlaMinutes',
  'currencyCode',
  'costPerPeriod',
  'costPeriod',
  'renewalReminderDays',
  'termsDocumentUrl',
  'creditUnitAmount',
  'creditCapPerMonth',
  'gracePeriodMinutes',
];

const REFUSED_AMOUNTS = [-1, 0.001, 1e-7, '5', NaN];
const REFUSED_WHOLE_NUMBERS = [-1, 1.5, 2_147_483_648, '5'];
const REFUSED_TEXTS = [5, 'a\u0000'];
const REFUSED_DATES = ['', '2026-02-30', '2026-01-01T00:00:00Z', '2026-W01', '0000-01-01', null];

const REFUSED_VALUES: [field: string, values: unknown[]][] = [
  ['contractNumber', ['', '  ', null, ...REFUSED_TEXTS]],
  ['contractType', ['lease', '', null]],
  ['vendorId', ['', 'v1', null]],
  ['coverageType', ['some', null]],
  ['startDate', REFUSED_DATES],
  ['endDate', REFUSED_DATES],
  ['assetId', ['', 'press']],
  ['assetCategoryId', ['', 'presses']],
  ['responseSlaMinutes', REFUSED_WHOLE_NUMBERS],
  ['resolutionSlaMinutes', REFUSED_WHOLE_NUMBERS],
  ['renewalReminderDays', REFUSED_WHOLE_NUMBERS],
  ['gracePeriodMinutes', REFUSED_WHOLE_NUMBERS],
  ['currencyCode', ['EURO', 'US', 'U$D', ' ', ...REFUSED_TEXTS]],
  ['termsDocumentUrl', REFUSED_TEXTS],
  ['costPeriod', ['weekly', '']],
  ['costPerPeriod', [...REFUSED_AMOUNTS, 10_000_000_000]],
  ['creditUnitAmount', [...REFUSED_AMOUNTS, 1_000_000_000_000]],
  ['creditCapPerMonth', [...REFUSED_AMOUNTS, 1_000_000_000_000]],
  ['autoRenew', ['yes', null]],
  ['isActive', [1, null]],
  ['creditModel', ['free', null]],
];

async function readRefusedFields(
  requestClass: typeof CreateServiceContractRequest | typeof UpdateServiceContractRequest,
  body: object,
): Promise<string[]> {
  const problems = await validate(plainToInstance<object, object>(requestClass, body));
  return problems.map((problem) => problem.property);
}

describe('Service contract requests', () => {
  it.each(REFUSED_VALUES)('#543 a wrong value is refused, in a new contract and in a change: %s', async (field, values) => {
    for (const value of values) {
      expect(await readRefusedFields(CreateServiceContractRequest, { ...REQUIRED, [field]: value })).toEqual([field]);
      expect(await readRefusedFields(UpdateServiceContractRequest, { [field]: value })).toEqual([field]);
    }
  });

  it('#543 a new contract needs its six fields, and a change needs none', async () => {
    expect((await readRefusedFields(CreateServiceContractRequest, {})).sort()).toEqual([...REQUIRED_FIELDS].sort());
    expect(await readRefusedFields(CreateServiceContractRequest, REQUIRED)).toEqual([]);
    expect(await readRefusedFields(UpdateServiceContractRequest, {})).toEqual([]);
  });

  it('#543 null clears a field that a contract may leave out', async () => {
    const cleared = Object.fromEntries(CLEARABLE_FIELDS.map((field) => [field, null]));

    expect(await readRefusedFields(CreateServiceContractRequest, { ...REQUIRED, ...cleared })).toEqual([]);
    expect(await readRefusedFields(UpdateServiceContractRequest, cleared)).toEqual([]);
  });

  it('#543 an empty currency is read as none, because amounts cannot be shown with it', async () => {
    expect(plainToInstance(UpdateServiceContractRequest, { currencyCode: '' }).currencyCode).toBeNull();
    expect(await readRefusedFields(UpdateServiceContractRequest, { currencyCode: '' })).toEqual([]);
  });

  it('#543 an id in capitals is read in lower case, as the database gives it', () => {
    const { vendorId, assetId } = plainToInstance(CreateServiceContractRequest, {
      vendorId: REQUIRED.vendorId.toUpperCase(),
      assetId: REQUIRED.vendorId.toUpperCase(),
    });

    expect([vendorId, assetId]).toEqual([REQUIRED.vendorId, REQUIRED.vendorId]);
  });

  it('#543 the largest values that the database holds are accepted, and ids without a UUID version', async () => {
    const largest = {
      vendorId: '00000000-0000-0000-0000-000000000001',
      costPerPeriod: 9_999_999_999.99,
      creditUnitAmount: 999_999_999_999.99,
      creditCapPerMonth: 0,
      gracePeriodMinutes: 2_147_483_647,
    };

    expect(await readRefusedFields(UpdateServiceContractRequest, largest)).toEqual([]);
  });
});
