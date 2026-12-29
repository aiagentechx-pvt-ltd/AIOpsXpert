import { describe, expect, it } from 'vitest';
import type { AssetResponseDto, LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import { AssetOwnership } from '@aiopsxpert/domain';
import {
  findChangedLinks,
  listCoveredFirst,
  readCoveredAssets,
  refreshFailed,
  saveLinks,
  toAssetLabel,
} from './contract-asset-links';

function asset(id: string, ownership: AssetOwnership, ownershipContractRef?: string): AssetResponseDto {
  return { id, name: `Asset ${id}`, ownership, ownershipContractRef } as AssetResponseDto;
}

describe('Assets that a contract covers', () => {
  const press = asset('press', AssetOwnership.Leased, 'contract-1');
  const lathe = asset('lathe', AssetOwnership.Owned);
  const crane = asset('crane', AssetOwnership.Amc, 'contract-2');
  const assets = [press, lathe, crane];

  it('#396 TC2 only changed links are sent: none, when nothing was changed', () => {
    const covered = readCoveredAssets(assets, 'contract-1');

    expect([...covered]).toEqual([['press', 'leased']]);
    expect(findChangedLinks(assets, covered, 'contract-1')).toEqual([]);
  });

  it('#396 TC2 only changed links are sent: added, other ownership and removed', () => {
    const added = new Map([
      ['press', AssetOwnership.Leased],
      ['lathe', AssetOwnership.Rented],
    ]);

    expect(findChangedLinks(assets, added, 'contract-1')).toEqual([
      { asset: lathe, request: { ownership: 'rented', contractId: 'contract-1' } },
    ]);
    expect(findChangedLinks(assets, new Map([['press', AssetOwnership.Amc]]), 'contract-1')).toEqual([
      { asset: press, request: { ownership: 'amc', contractId: 'contract-1' } },
    ]);
    expect(findChangedLinks(assets, new Map(), 'contract-1')).toEqual([
      { asset: press, request: { ownership: 'leased', contractId: null } },
    ]);
  });

  it('#396 TC2 only changed links are sent: after one of two failed, that one', async () => {
    const covered = new Map([
      ['press', AssetOwnership.Leased],
      ['lathe', AssetOwnership.Rented],
      ['crane', AssetOwnership.Amc],
    ]);
    const links = findChangedLinks(assets, covered, 'contract-1');
    const failsForLathe = async (assetId: string, { ownership, contractId }: LinkAssetContractRequest) => {
      if (assetId === 'lathe') throw new Error('Failed to fetch');
      return asset(assetId, ownership, contractId ?? undefined);
    };

    const result = await saveLinks(assets, links, failsForLathe);

    expect(links.map((link) => link.asset.id)).toEqual(['lathe', 'crane']);
    expect(result.failures).toEqual([{ asset: lathe, error: new Error('Failed to fetch') }]);
    expect(findChangedLinks(result.assets, covered, 'contract-1').map((link) => link.asset.id)).toEqual(['lathe']);
  });

  it('#396 TC2 only changed links are sent: not one that was saved although its answer was lost', () => {
    const covered = new Map([
      ['press', AssetOwnership.Leased],
      ['lathe', AssetOwnership.Rented],
    ]);
    const savedLathe = asset('lathe', AssetOwnership.Rented, 'contract-1');
    const linkedByAnotherUser = asset('crane', AssetOwnership.Amc, 'contract-1');
    const failures = [{ asset: lathe, error: new Error('Failed to fetch') }];

    const refreshed = refreshFailed(assets, failures, [press, savedLathe, linkedByAnotherUser]);

    expect(refreshed).toEqual([press, savedLathe, crane]);
    expect(findChangedLinks(refreshed, covered, 'contract-1')).toEqual([]);
    expect(refreshFailed(assets, failures, [])).toEqual(assets);
  });

  it('#396 the covered assets come first in the list', () => {
    const covered = readCoveredAssets(assets, 'contract-2');

    expect(listCoveredFirst(assets, covered)).toEqual([crane, press, lathe]);
  });

  it('#396 the serial number tells assets with the same name apart', () => {
    expect(toAssetLabel({ ...press, serialNumber: 'SN-7' })).toBe('Asset press (SN-7)');
    expect(toAssetLabel(press)).toBe('Asset press');
  });

  it('#396 TC2 a contract that is not saved yet covers nothing', () => {
    expect(readCoveredAssets(assets, undefined).size).toBe(0);
  });
});
