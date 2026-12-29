import type { AssetResponseDto, LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import type { AssetOwnership } from '@aiopsxpert/domain';

/** The ownership of each covered asset, by the asset's id. */
export type CoveredAssets = ReadonlyMap<string, AssetOwnership>;

export interface ChangedLink {
  asset: AssetResponseDto;
  request: LinkAssetContractRequest;
}

export interface LinkFailure {
  asset: AssetResponseDto;
  error: unknown;
}

/** Two assets can have the same name; the serial number tells them apart. */
export function toAssetLabel({ name, serialNumber }: AssetResponseDto): string {
  return serialNumber ? `${name} (${serialNumber})` : name;
}

/** `contractId` is absent for a contract that is not saved yet. */
export function readCoveredAssets(assets: AssetResponseDto[], contractId: string | undefined): CoveredAssets {
  if (!contractId) return new Map();
  const covered = assets.filter((asset) => asset.ownershipContractRef === contractId);
  return new Map(covered.map((asset) => [asset.id, asset.ownership]));
}

export function listCoveredFirst(assets: AssetResponseDto[], covered: CoveredAssets): AssetResponseDto[] {
  return [...assets.filter(({ id }) => covered.has(id)), ...assets.filter(({ id }) => !covered.has(id))];
}

/** What must be saved so that the contract covers exactly the assets in `covered`. */
export function findChangedLinks(assets: AssetResponseDto[], covered: CoveredAssets, contractId: string): ChangedLink[] {
  return assets.flatMap((asset): ChangedLink[] => {
    const isLinked = asset.ownershipContractRef === contractId;
    const ownership = covered.get(asset.id);
    if (ownership) {
      const isUnchanged = isLinked && asset.ownership === ownership;
      return isUnchanged ? [] : [{ asset, request: { ownership, contractId } }];
    }
    return isLinked ? [{ asset, request: { ownership: asset.ownership, contractId: null } }] : [];
  });
}

/**
 * Saves the links one after another. One that fails does not stop the others.
 * Gives the assets as they are now, so that `findChangedLinks` finds only what failed.
 */
export async function saveLinks(
  assets: AssetResponseDto[],
  links: ChangedLink[],
  saveLink: (assetId: string, request: LinkAssetContractRequest) => Promise<AssetResponseDto>,
): Promise<{ assets: AssetResponseDto[]; failures: LinkFailure[] }> {
  const savedAssets = new Map<string, AssetResponseDto>();
  const failures: LinkFailure[] = [];
  for (const { asset, request } of links) {
    try {
      savedAssets.set(asset.id, await saveLink(asset.id, request));
    } catch (error) {
      failures.push({ asset, error });
    }
  }
  return { assets: assets.map((asset) => savedAssets.get(asset.id) ?? asset), failures };
}

/**
 * Takes only the failed assets as they are in `reloaded`: such a link can be saved although its answer was lost.
 * What someone else changed on the other assets in the meantime must not look like a choice made in this form.
 */
export function refreshFailed(
  assets: AssetResponseDto[],
  failures: LinkFailure[],
  reloaded: AssetResponseDto[],
): AssetResponseDto[] {
  const failedIds = failures.map(({ asset }) => asset.id);
  const refreshed = new Map(reloaded.filter(({ id }) => failedIds.includes(id)).map((asset) => [asset.id, asset]));
  return assets.map((asset) => refreshed.get(asset.id) ?? asset);
}
