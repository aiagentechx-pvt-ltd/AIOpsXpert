import React from 'react';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { AssetOwnership } from '@aiopsxpert/domain';
import type { CoveredAssets, LoadedAssets } from '@/lib/contract-credit-form';

interface ContractAssetListProps {
  assets: LoadedAssets;
  /** Absent for a contract that is not saved yet. */
  contractId?: string;
  covered: CoveredAssets;
  onChange: (covered: CoveredAssets) => void;
}

/** The ownerships that can have a contract. */
const OWNERSHIPS = [
  { value: AssetOwnership.Amc, label: 'AMC' },
  { value: AssetOwnership.Rented, label: 'Rented' },
  { value: AssetOwnership.Leased, label: 'Leased' },
];

export const ContractAssetList: React.FC<ContractAssetListProps> = ({ assets, contractId, covered, onChange }) => {
  const setOwnership = (assetId: string, ownership: AssetOwnership) => onChange(new Map(covered).set(assetId, ownership));

  const toggle = (asset: AssetResponseDto) => {
    if (!covered.has(asset.id)) return setOwnership(asset.id, firstOwnership(asset));
    onChange(new Map([...covered].filter(([assetId]) => assetId !== asset.id)));
  };

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-foreground">Covered assets</legend>
      {assets.state === 'loading' && <Note role="status">Loading…</Note>}
      {assets.state === 'failed' && (
        <Note role="alert">The assets could not be loaded. The contract can be saved without a change to its assets.</Note>
      )}
      {assets.state === 'ready' && assets.options.length === 0 && <Note role="status">There are no assets yet.</Note>}
      <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-md border border-border empty:hidden">
        {assets.options.map((asset) => (
          <li key={asset.id} className="flex flex-wrap items-center justify-between gap-2 px-3">
            <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                checked={covered.has(asset.id)}
                onChange={() => toggle(asset)}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              <span>
                {asset.name}
                {asset.ownershipContractRef && asset.ownershipContractRef !== contractId && (
                  <span className="block text-xs text-muted-foreground">Another contract covers it now</span>
                )}
              </span>
            </label>
            {covered.has(asset.id) && (
              <select
                aria-label={`Ownership of ${asset.name}`}
                value={covered.get(asset.id)}
                onChange={(event) => setOwnership(asset.id, event.target.value as AssetOwnership)}
                className="h-11 rounded-md border border-border bg-background px-3 text-sm text-foreground"
              >
                {OWNERSHIPS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </li>
        ))}
      </ul>
    </fieldset>
  );
};

/** What the asset already is, when that can have a contract; else AMC. */
function firstOwnership(asset: AssetResponseDto): AssetOwnership {
  return OWNERSHIPS.some(({ value }) => value === asset.ownership) ? asset.ownership : AssetOwnership.Amc;
}

const Note: React.FC<React.PropsWithChildren<{ role: 'status' | 'alert' }>> = ({ role, children }) => (
  <p role={role} className="text-sm text-muted-foreground">
    {children}
  </p>
);
