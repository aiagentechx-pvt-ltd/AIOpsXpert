import { describe, expect, it } from 'vitest';
import {
  findRangeProblem,
  hasAnyFilter,
  MAX_FILTER_VALUES,
  readBreakdownQuery,
  todayIn,
  withFilterToggled,
  withoutFilters,
  withPeriod,
} from './breakdown-filters';

const NO_FILTERS = {
  siteIds: [],
  assetIds: [],
  assetCategoryIds: [],
  breakdownReasonIds: [],
  technicianUserIds: [],
  priorities: [],
  statuses: [],
};

const TODAY = '2026-03-10';

const read = (addressBar: string) => readBreakdownQuery(new URLSearchParams(addressBar));
const customRange = (fromDate?: string, toDate?: string) => ({ preset: 'custom' as const, fromDate, toDate });

describe('Breakdown filters in the address bar (#104)', () => {
  it('#104 TC1 without filters in the address bar the period is today', () => {
    expect(read('')).toEqual({ preset: 'today', ...NO_FILTERS });
    expect(read('preset=last_century')).toEqual({ preset: 'today', ...NO_FILTERS });
  });

  it('#104 TC1 filters round-trip through the address bar', () => {
    let params = withPeriod(new URLSearchParams(), customRange('2026-03-01', '2026-03-05'));
    params = withFilterToggled(params, 'siteIds', 'site 1&2');
    params = withFilterToggled(params, 'siteIds', 'site-3');
    params = withFilterToggled(params, 'assetIds', 'asset-1');
    params = withFilterToggled(params, 'assetCategoryIds', 'category-1');
    params = withFilterToggled(params, 'breakdownReasonIds', 'reason-1');
    params = withFilterToggled(params, 'technicianUserIds', 'user-1');
    params = withFilterToggled(params, 'priorities', 'high');
    params = withFilterToggled(params, 'statuses', 'in_progress');

    expect(read(params.toString())).toEqual({
      preset: 'custom',
      fromDate: '2026-03-01',
      toDate: '2026-03-05',
      siteIds: ['site 1&2', 'site-3'],
      assetIds: ['asset-1'],
      assetCategoryIds: ['category-1'],
      breakdownReasonIds: ['reason-1'],
      technicianUserIds: ['user-1'],
      priorities: ['high'],
      statuses: ['in_progress'],
    });
  });

  it('#104 TC1 values the API would refuse are not read', () => {
    const tooLong = 'x'.repeat(65);

    expect(
      read(`preset=today&fromDate=2026-03-01&siteIds=&siteIds=${tooLong}&siteIds=s1&siteIds=s1&priorities=urgent&statuses=draft`)
    ).toEqual({ preset: 'today', ...NO_FILTERS, siteIds: ['s1'] });
  });

  it('#104 TC1 choosing a preset removes the custom dates and keeps everything else', () => {
    const params = new URLSearchParams('tab=analytics&preset=custom&fromDate=2026-03-01&toDate=2026-03-05&siteIds=s1');

    expect(withPeriod(params, { preset: 'yesterday' }).toString()).toBe('tab=analytics&siteIds=s1&preset=yesterday');
  });

  it('#104 TC1 choosing a value again removes it', () => {
    const params = new URLSearchParams('siteIds=s1&siteIds=s2');

    expect(read(withFilterToggled(params, 'siteIds', 's1').toString()).siteIds).toEqual(['s2']);
  });

  it('#104 TC1 one filter never holds more values than the API accepts', () => {
    const full = new URLSearchParams(Array.from({ length: MAX_FILTER_VALUES }, (_, index) => ['siteIds', `s${index}`]));

    expect(read(withFilterToggled(full, 'siteIds', 'one-more').toString()).siteIds).toHaveLength(MAX_FILTER_VALUES);
    expect(read(withFilterToggled(full, 'siteIds', 's0').toString()).siteIds).toHaveLength(MAX_FILTER_VALUES - 1);
  });

  it('#104 TC1 a value repeated in the address bar counts once towards the limit', () => {
    const repeated = new URLSearchParams(Array.from({ length: MAX_FILTER_VALUES }, () => ['siteIds', 's1']));

    expect(read(withFilterToggled(repeated, 'siteIds', 's2').toString()).siteIds).toEqual(['s1', 's2']);
  });

  it('#104 TC2 a bad custom range is caught before any request', () => {
    expect(findRangeProblem(customRange('2026-03-01'), TODAY)).toBe('incomplete');
    expect(findRangeProblem(customRange(undefined, '2026-03-01'), TODAY)).toBe('incomplete');
    expect(findRangeProblem(customRange('2026-03-05', '2026-03-04'), TODAY)).toBe('reversed');
    expect(findRangeProblem(customRange('2026-03-05', '2026-03-11'), TODAY)).toBe('inFuture');
    // 9 December to 10 March, both included, is 92 days.
    expect(findRangeProblem(customRange('2025-12-08', TODAY), TODAY)).toBe('tooLong');
    expect(findRangeProblem(customRange('2025-12-09', TODAY), TODAY)).toBeUndefined();
    expect(findRangeProblem(customRange(TODAY, TODAY), TODAY)).toBeUndefined();
  });

  it('#104 TC2 a date that does not exist counts as missing', () => {
    const query = read('preset=custom&fromDate=2026-02-30&toDate=2026-03-01');

    expect(query.fromDate).toBeUndefined();
    expect(findRangeProblem(query, TODAY)).toBe('incomplete');
    expect(read('preset=custom&fromDate=%2B012026-03-01').fromDate).toBeUndefined();
  });

  it('#104 TC2 a preset never has a range problem', () => {
    expect(findRangeProblem({ preset: 'today' }, TODAY)).toBeUndefined();
  });

  it('#104 TC2 today is the day in the tenant time zone, or the latest day anywhere while the zone is unknown', () => {
    const now = new Date('2026-03-10T20:00:00Z');

    expect(todayIn('America/New_York', now)).toBe('2026-03-10');
    expect(todayIn('Asia/Kolkata', now)).toBe('2026-03-11');
    expect(todayIn(undefined, new Date('2026-03-10T10:00:00Z'))).toBe('2026-03-11');
  });

  it('#104 clearing the filters keeps the period', () => {
    const params = new URLSearchParams('tab=analytics&preset=yesterday&siteIds=s1&priorities=high&statuses=created');

    expect(withoutFilters(params).toString()).toBe('tab=analytics&preset=yesterday');
  });

  it.each([
    ['preset=yesterday', false],
    ['priorities=unknown', false],
    ['siteIds=s1', true],
    ['assetIds=a1', true],
    ['assetCategoryIds=c1', true],
    ['breakdownReasonIds=r1', true],
    ['technicianUserIds=u1', true],
    ['priorities=high', true],
    ['statuses=created', true],
  ])('#105 the address "%s" has a filter: %s', (address, expected) => {
    expect(hasAnyFilter(readBreakdownQuery(new URLSearchParams(address)))).toBe(expected);
  });
});
