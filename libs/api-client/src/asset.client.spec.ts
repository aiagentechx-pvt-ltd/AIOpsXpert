import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import { AssetOwnership } from '@aiopsxpert/domain';
import { AssetClient } from './asset.client';

describe('AssetClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('#395 the asset client links an asset to its contract', async () => {
    const linkedAsset = { id: 'press-1', ownership: 'leased', ownershipContractRef: 'contract-1' };
    const fetchFromApi = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: linkedAsset })));
    vi.stubGlobal('fetch', fetchFromApi);
    const request: LinkAssetContractRequest = { ownership: AssetOwnership.Leased, contractId: 'contract-1' };

    expect(await new AssetClient('/api').linkContract('press-1', request)).toEqual(linkedAsset);
    expect(fetchFromApi).toHaveBeenCalledWith(
      '/api/assets/press-1/contract',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify(request) })
    );
  });
});
