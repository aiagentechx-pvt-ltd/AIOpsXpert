import { afterEach, describe, expect, it, vi } from 'vitest';
import { BreakdownFilterOptionsResponse, BreakdownSummaryResponse } from '@aiopsxpert/api-contracts';
import { WorkOrderPriority, WorkOrderStatus } from '@aiopsxpert/domain';
import { BreakdownControlCenterClient } from './breakdown-control-center.client';

const SUMMARY: BreakdownSummaryResponse = {
  range: { from: '2026-03-10T18:30:00Z', to: '2026-03-11T18:30:00Z', timeZone: 'Asia/Kolkata' },
  kpis: {
    breakdownCount: 1,
    totalDowntimeMinutes: 70.25,
    averageDowntimeMinutes: 70.25,
    meanTimeToRespondMinutes: 10,
    meanTimeToRepairMinutes: null,
    openCount: 1,
    resolvedCount: 0,
    pastSlaCount: 0
  }
};

const FILTER_OPTIONS: BreakdownFilterOptionsResponse = {
  sites: [{ id: 'site-a', name: 'Plant A' }],
  assets: [],
  assetCategories: [],
  breakdownReasons: [],
  technicians: [],
  priorities: [WorkOrderPriority.High],
  statuses: [WorkOrderStatus.Created]
};

function stubApiAnswer(result: BreakdownSummaryResponse | BreakdownFilterOptionsResponse) {
  const fetchFromApi = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => new Response(JSON.stringify({ success: true, data: result })));
  vi.stubGlobal('fetch', fetchFromApi);
  return fetchFromApi;
}

describe('BreakdownControlCenterClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('#103 TC1 multi-select filters are sent as repeated parameters', async () => {
    const fetchFromApi = stubApiAnswer(SUMMARY);

    await new BreakdownControlCenterClient('/api').getSummary({
      preset: 'custom',
      fromDate: '2026-03-01',
      toDate: '2026-03-10',
      siteIds: ['site-a', 'site-b'],
      priorities: [WorkOrderPriority.High, WorkOrderPriority.Critical]
    });

    expect(fetchFromApi).toHaveBeenCalledWith(
      '/api/breakdown-control-center/summary?preset=custom&fromDate=2026-03-01&toDate=2026-03-10' +
        '&siteIds=site-a&siteIds=site-b&priorities=high&priorities=critical',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('#103 filters and dates that are not set are not sent', async () => {
    const fetchFromApi = stubApiAnswer(SUMMARY);

    await new BreakdownControlCenterClient('/api').getSummary({ preset: 'today', fromDate: undefined, siteIds: [] });

    expect(fetchFromApi).toHaveBeenCalledWith('/api/breakdown-control-center/summary?preset=today', expect.anything());
  });

  it('#103 the summary is returned without its response envelope', async () => {
    stubApiAnswer(SUMMARY);

    expect(await new BreakdownControlCenterClient('/api').getSummary({ preset: 'today' })).toEqual(SUMMARY);
  });

  it('#103 the filter options are returned without their response envelope', async () => {
    const fetchFromApi = stubApiAnswer(FILTER_OPTIONS);

    expect(await new BreakdownControlCenterClient('/api').getFilterOptions()).toEqual(FILTER_OPTIONS);
    expect(fetchFromApi).toHaveBeenCalledWith('/api/breakdown-control-center/filter-options', expect.anything());
  });
});
