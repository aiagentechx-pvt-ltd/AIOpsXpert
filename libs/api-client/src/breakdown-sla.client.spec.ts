import { afterEach, describe, expect, it, vi } from 'vitest';
import { BreakdownSlaTargetResponse, SaveBreakdownSlaTargetsRequest } from '@aiopsxpert/api-contracts';
import { WorkOrderPriority } from '@aiopsxpert/domain';
import { BreakdownSlaClient } from './breakdown-sla.client';

const TARGETS_URL = '/api/settings/breakdown-sla-targets';

function apiResponse(targets: BreakdownSlaTargetResponse[]): Response {
  return new Response(JSON.stringify({ success: true, data: targets }));
}

describe('BreakdownSlaClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('#92 TC1 the SLA client calls the SLA routes', async () => {
    const storedTarget: BreakdownSlaTargetResponse = {
      priority: WorkOrderPriority.High,
      responseMinutes: 15,
      repairMinutes: 60,
      version: 1
    };
    const savedTarget = { ...storedTarget, responseMinutes: 10, version: 2 };
    const saveRequest: SaveBreakdownSlaTargetsRequest = {
      targets: [{ priority: WorkOrderPriority.High, responseMinutes: 10, repairMinutes: 60, expectedVersion: 1 }]
    };
    const fetchFromApi = vi
      .fn()
      .mockResolvedValueOnce(apiResponse([storedTarget]))
      .mockResolvedValueOnce(apiResponse([savedTarget]));
    vi.stubGlobal('fetch', fetchFromApi);
    const client = new BreakdownSlaClient('/api');

    expect(await client.list()).toEqual([storedTarget]);
    expect(fetchFromApi).toHaveBeenLastCalledWith(TARGETS_URL, expect.objectContaining({ method: 'GET' }));

    expect(await client.saveAll(saveRequest)).toEqual([savedTarget]);
    expect(fetchFromApi).toHaveBeenLastCalledWith(
      TARGETS_URL,
      expect.objectContaining({ method: 'PUT', body: JSON.stringify(saveRequest) })
    );
  });
});
