// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BreakdownAnalyticsQueryDto } from '../index';

const ID_FILTERS = ['siteIds', 'assetIds', 'assetCategoryIds', 'breakdownReasonIds', 'technicianUserIds'];

const readQuery = (query: object) => plainToInstance(BreakdownAnalyticsQueryDto, query);

async function failedFields(query: object): Promise<string[]> {
  const errors = await validate(readQuery(query));
  return errors.map((error) => error.property);
}

const idList = (count: number) => Array.from({ length: count }, (_, index) => `id-${index}`);

/** The shape in which the API's query parser delivers more than 20 repeated values: { 0: …, 1: …, 2: … }. */
const keyedByIndex = (values: string[]) => Object.fromEntries(values.entries());

describe('Breakdown analytics query contract (#95)', () => {
  it('#95 TC1 a custom range needs both dates as calendar dates', async () => {
    expect(await failedFields({ preset: 'custom' })).toEqual(['fromDate', 'toDate']);
    expect(await failedFields({ preset: 'custom', fromDate: '2026-03-01' })).toEqual(['toDate']);
    expect(await failedFields({ preset: 'custom', fromDate: '01/03/2026', toDate: '2026-03-02' })).toEqual(['fromDate']);
    expect(await failedFields({ preset: 'custom', fromDate: '2026-03-01', toDate: '2026-03-02T00:00:00Z' })).toEqual(['toDate']);
    expect(await failedFields({ preset: 'custom', fromDate: '2026-02-30', toDate: '2026-03-02' })).toEqual(['fromDate']);
    expect(await failedFields({ preset: 'custom', fromDate: '2028-02-29', toDate: '2028-03-02' })).toEqual([]);
  });

  it('#95 TC1 the message for a bad date names the field', async () => {
    const [fromDateError, toDateError] = await validate(readQuery({ preset: 'custom' }));

    expect(fromDateError.constraints?.matches).toContain('fromDate');
    expect(toDateError.constraints?.matches).toContain('toDate');
  });

  it('#95 TC1 a malformed date is refused with any preset', async () => {
    expect(await failedFields({ preset: 'today', fromDate: 'yesterday' })).toEqual(['fromDate']);
    expect(await failedFields({ preset: 'today', toDate: 'yesterday' })).toEqual(['toDate']);
  });

  it('#95 TC2 only breakdown statuses shown on the screen can be filtered', async () => {
    const shownStatuses = ['created', 'assigned', 'in_progress', 'paused', 'reopened', 'completed', 'approved'];

    expect(await failedFields({ statuses: 'draft' })).toEqual(['statuses']);
    expect(await failedFields({ statuses: 'cancelled' })).toEqual(['statuses']);
    expect(await failedFields({ statuses: ['created', 'cancelled'] })).toEqual(['statuses']);
    expect(await failedFields({ statuses: shownStatuses })).toEqual([]);
  });

  it.each(ID_FILTERS)(
    '#95 TC3 a single filter value is read as a list, at most 50 (%s)',
    async (filter) => {
      expect(readQuery({ [filter]: 'x' })).toMatchObject({ [filter]: ['x'] });
      expect(await failedFields({ [filter]: 'x' })).toEqual([]);
      expect(await failedFields({ [filter]: idList(50) })).toEqual([]);
      expect(await failedFields({ [filter]: idList(51) })).toEqual([filter]);
    },
  );

  it('#95 TC3 a single priority or status is read as a list, at most 50', async () => {
    expect(readQuery({ priorities: 'high' }).priorities).toEqual(['high']);
    expect(readQuery({ statuses: 'paused' }).statuses).toEqual(['paused']);
    expect(await failedFields({ priorities: Array(51).fill('high') })).toEqual(['priorities']);
    expect(await failedFields({ statuses: Array(51).fill('paused') })).toEqual(['statuses']);
  });

  it('#95 TC3 more than 20 repeated values are still read as a list', async () => {
    expect(readQuery({ siteIds: keyedByIndex(idList(21)) }).siteIds).toEqual(idList(21));
    expect(await failedFields({ siteIds: keyedByIndex(idList(50)) })).toEqual([]);
    expect(await failedFields({ siteIds: keyedByIndex(idList(51)) })).toEqual(['siteIds']);
  });

  it('#95 a query without a period or filters means today, unfiltered', async () => {
    const query = readQuery({});

    expect(query.preset).toBe('today');
    expect(query.siteIds).toBeUndefined();
    expect(query.statuses).toBeUndefined();
    expect(await validate(query)).toEqual([]);
  });

  it('#95 an unknown period or priority is refused', async () => {
    expect(await failedFields({ preset: 'last_year' })).toEqual(['preset']);
    expect(await failedFields({ priorities: ['high', 'urgent'] })).toEqual(['priorities']);
  });

  it.each(ID_FILTERS)('#95 a filter id has 1 to 64 characters (%s)', async (filter) => {
    expect(await failedFields({ [filter]: '' })).toEqual([filter]);
    expect(await failedFields({ [filter]: 'x'.repeat(64) })).toEqual([]);
    expect(await failedFields({ [filter]: 'x'.repeat(65) })).toEqual([filter]);
  });

  it('#95 a tenant id in the query is dropped', async () => {
    const query = readQuery({ tenantId: 'another-tenant' });
    await validate(query, { whitelist: true });

    expect(query).not.toHaveProperty('tenantId');
  });
});
