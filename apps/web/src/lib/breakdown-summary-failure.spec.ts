import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '@aiopsxpert/api-client';
import { readSummaryFailure } from './breakdown-summary-failure';

describe('readSummaryFailure', () => {
  it.each([
    [new ApiRequestError('toDate is after today', 400, 'ERROR_VALIDATION'), 'invalidPeriod'],
    [new ApiRequestError('no', 403, 'ERROR_FORBIDDEN'), 'noAccess'],
    [new ApiRequestError('broken', 500, 'ERROR_INTERNAL'), 'loadFailed'],
    [new TypeError('Failed to fetch'), 'loadFailed'],
  ])('#105 %s is shown as %s', (error, expected) => {
    expect(readSummaryFailure(error)).toBe(expected);
  });
});
