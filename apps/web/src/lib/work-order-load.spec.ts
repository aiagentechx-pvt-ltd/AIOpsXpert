import { ApiRequestError } from '@aiopsxpert/api-client';
import { describe, expect, it } from 'vitest';
import { readWorkOrderFailure } from './work-order-load';

describe('a work order that cannot be loaded', () => {
  it.each([
    { status: 404, state: 'notFound' },
    { status: 400, state: 'failed' },
    { status: 401, state: 'failed' },
    { status: 403, state: 'failed' },
    { status: 500, state: 'failed' },
  ])('#313 TC1 status $status is shown as $state', ({ status, state }) => {
    expect(readWorkOrderFailure(new ApiRequestError('Refused', status))).toBe(state);
  });

  it('#313 no answer from the API is shown as failed', () => {
    expect(readWorkOrderFailure(new TypeError('Failed to fetch'))).toBe('failed');
  });
});
