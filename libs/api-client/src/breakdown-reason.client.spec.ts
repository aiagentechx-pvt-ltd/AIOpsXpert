import { describe, it, expect, vi } from 'vitest';
import { BreakdownReasonResponse } from '@aiopsxpert/api-contracts';
import { BreakdownReasonClient } from './breakdown-reason.client';

describe('BreakdownReasonClient', () => {
  it('#84 TC1 the reason client calls the reason routes', async () => {
    const beltSnapped: BreakdownReasonResponse = { id: 'reason-belt', name: 'Belt snapped', isActive: true, version: 1 };
    const oldSensorFault: BreakdownReasonResponse = { id: 'reason-sensor', name: 'Old sensor fault', isActive: false, version: 2 };
    const beltTorn: BreakdownReasonResponse = { ...beltSnapped, name: 'Belt torn', version: 2 };
    const createRequest = { name: 'Belt snapped' };
    const updateRequest = { name: 'Belt torn', expectedVersion: 1 };

    const client = new BreakdownReasonClient('/api');
    const get = vi.spyOn(client, 'get');
    const post = vi.spyOn(client, 'post').mockResolvedValue({ success: true, data: beltSnapped });
    const patch = vi.spyOn(client, 'patch').mockResolvedValue({ success: true, data: beltTorn });

    get.mockResolvedValueOnce({ success: true, data: [beltSnapped] });
    expect(await client.listActive()).toEqual([beltSnapped]);
    expect(get).toHaveBeenLastCalledWith('/breakdown-reasons');

    get.mockResolvedValueOnce({ success: true, data: [beltSnapped, oldSensorFault] });
    expect(await client.listAll()).toEqual([beltSnapped, oldSensorFault]);
    expect(get).toHaveBeenLastCalledWith('/settings/breakdown-reasons');

    expect(await client.create(createRequest)).toEqual(beltSnapped);
    expect(post).toHaveBeenCalledWith('/settings/breakdown-reasons', createRequest);

    expect(await client.update('reason-belt', updateRequest)).toEqual(beltTorn);
    expect(patch).toHaveBeenCalledWith('/settings/breakdown-reasons/reason-belt', updateRequest);
  });
});
