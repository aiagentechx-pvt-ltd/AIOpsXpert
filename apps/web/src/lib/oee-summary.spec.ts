import { ApiRequestError } from '@aiopsxpert/api-client';
import type { OeeRecord } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { hasOeePage, loadOeeSummary } from './oee-summary';

/** The API's answer, which the client types as the bare list. */
function answerWith(data?: OeeRecord[]): OeeRecord[] {
  return { success: true, data, intlCode: 'SUCCESS_OK' } as unknown as OeeRecord[];
}

describe('the OEE figures of the dashboard', () => {
  it.each([
    { failure: 'the API refuses it', request: () => Promise.reject(new ApiRequestError('Forbidden', 403)) },
    { failure: 'the API is down', request: () => Promise.reject(new TypeError('Failed to fetch')) },
    { failure: 'the answer has no data', request: async () => answerWith() },
  ])('#470 TC2 a failed request shows no machine: $failure', async ({ request }) => {
    expect(await loadOeeSummary(request())).toEqual({ state: 'loadFailed', records: [] });
  });

  it.each([
    { user: 'without the page', menus: ['/', '/assets', '/oee/downtime'] },
    { user: 'whose menus are not read yet', menus: undefined },
  ])('#496 TC1 without the OEE page there is no card and no request: a user $user', ({ menus }) => {
    expect(hasOeePage(menus)).toBe(false);
  });

  it('#496 a user with the OEE page gets the card', () => {
    expect(hasOeePage(['/', '/oee'])).toBe(true);
  });

  it('#496 TC2 an empty answer is explained', async () => {
    expect(await loadOeeSummary(Promise.resolve(answerWith([])))).toEqual({ state: 'empty', records: [] });
  });

  it('#470 the machines are those the API sent', async () => {
    const press: OeeRecord = {
      id: 'record-1',
      tenantId: 'tenant-1',
      assetId: 'press',
      siteId: 'pune',
      date: new Date('2026-12-28'),
      plannedProductionTime: 480,
      actualRunTime: 400,
      idealCycleTime: 1,
      totalPieces: 380,
      goodPieces: 370,
      availability: 83.33,
      performance: 95,
      quality: 97.37,
      oee: 77.08,
    };

    expect(await loadOeeSummary(Promise.resolve(answerWith([press])))).toEqual({ state: 'ready', records: [press] });
  });
});
