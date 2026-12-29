import type { AssetResponseDto, LinkAssetContractRequest } from '@aiopsxpert/api-contracts';
import { AssetOwnership, ContractCreditModel } from '@aiopsxpert/domain';

/** How a late repair earns a credit. The numbers are the text that was typed. */
export interface ContractCreditForm {
  creditModel: ContractCreditModel;
  unitAmount: string;
  capPerMonth: string;
  graceMinutes: string;
}

export type CreditField = keyof ContractCreditForm;

export const EMPTY_CREDIT_FORM: ContractCreditForm = {
  creditModel: ContractCreditModel.None,
  unitAmount: '',
  capPerMonth: '',
  graceMinutes: '',
};

/** The credit terms as the API sends and takes them. `null` clears a field; the API keeps one that is left out. */
export interface CreditTerms {
  creditModel: ContractCreditModel;
  creditUnitAmount?: number | null;
  creditCapPerMonth?: number | null;
  gracePeriodMinutes?: number | null;
}

/** The tenant's assets, from which the user chooses the covered ones. */
export interface LoadedAssets {
  state: 'loading' | 'ready' | 'failed';
  options: AssetResponseDto[];
}

export const LOADING_ASSETS: LoadedAssets = { state: 'loading', options: [] };

/** The ownership of each covered asset, by the asset's id. */
export type CoveredAssets = ReadonlyMap<string, AssetOwnership>;

export interface ChangedLink {
  asset: AssetResponseDto;
  request: LinkAssetContractRequest;
}

export interface LinkFailure {
  assetName: string;
  error: unknown;
}

const NO_CREDIT: CreditTerms = {
  creditModel: ContractCreditModel.None,
  creditUnitAmount: null,
  creditCapPerMonth: null,
  gracePeriodMinutes: null,
};

const AMOUNT_MODELS = [
  ContractCreditModel.DailyCreditAmount,
  ContractCreditModel.PercentOfMonthly,
  ContractCreditModel.FixedPerBreach,
];

const COST_MODELS = [ContractCreditModel.ProRataHours, ContractCreditModel.PercentOfMonthly];

/** What the database holds: 12 digits and two decimals. It would store 0.001 as 0. */
const AMOUNT = /^\d{1,12}$|^\d{1,12}\.\d{1,2}$/;
const WHOLE_NUMBER = /^\d{1,9}$/;

/** The model `pro_rata_hours` takes the hours from the contract's cost, so it needs no amount of its own. */
export function needsUnitAmount(model: ContractCreditModel): boolean {
  return AMOUNT_MODELS.includes(model);
}

export function toCreditForm(contract: CreditTerms): ContractCreditForm {
  return {
    creditModel: contract.creditModel,
    unitAmount: toText(contract.creditUnitAmount),
    capPerMonth: toText(contract.creditCapPerMonth),
    graceMinutes: toText(contract.gracePeriodMinutes),
  };
}

/** The fields that cannot be saved as they are. */
export function findCreditProblems(form: ContractCreditForm, costPerPeriod: number): CreditField[] {
  // Without a credit the other fields are hidden, so what is left in them does not count.
  if (form.creditModel === ContractCreditModel.None) return [];
  const problems: CreditField[] = [];
  if (COST_MODELS.includes(form.creditModel) && costPerPeriod <= 0) problems.push('creditModel');
  if (needsUnitAmount(form.creditModel) && !isPositiveAmount(form.unitAmount)) problems.push('unitAmount');
  if (!isEmptyOr(AMOUNT, form.capPerMonth)) problems.push('capPerMonth');
  if (!isEmptyOr(WHOLE_NUMBER, form.graceMinutes)) problems.push('graceMinutes');
  return problems;
}

/** Call it for a form without problems. */
export function toCreditTerms(form: ContractCreditForm): CreditTerms {
  if (form.creditModel === ContractCreditModel.None) return NO_CREDIT;
  return {
    creditModel: form.creditModel,
    creditUnitAmount: needsUnitAmount(form.creditModel) ? toNumber(form.unitAmount) : null,
    creditCapPerMonth: toNumber(form.capPerMonth),
    gracePeriodMinutes: toNumber(form.graceMinutes),
  };
}

/** The API sends the list inside `data`, although the client types the answer as the list itself. */
export async function loadAssets(request: Promise<AssetResponseDto[] & { data?: AssetResponseDto[] }>): Promise<LoadedAssets> {
  try {
    const { data } = await request;
    return data ? { state: 'ready', options: data } : { state: 'failed', options: [] };
  } catch {
    // The form says so beside the list.
    return { state: 'failed', options: [] };
  }
}

/** `contractId` is absent for a contract that is not saved yet. */
export function readCoveredAssets(assets: AssetResponseDto[], contractId: string | undefined): CoveredAssets {
  if (!contractId) return new Map();
  const covered = assets.filter((asset) => asset.ownershipContractRef === contractId);
  return new Map(covered.map((asset) => [asset.id, asset.ownership]));
}

/** What must be saved so that the contract covers exactly the assets in `covered`. */
export function findChangedLinks(assets: AssetResponseDto[], covered: CoveredAssets, contractId: string): ChangedLink[] {
  return assets.flatMap((asset): ChangedLink[] => {
    const isLinked = asset.ownershipContractRef === contractId;
    const ownership = covered.get(asset.id);
    if (!ownership) return isLinked ? [{ asset, request: { ownership: asset.ownership, contractId: null } }] : [];
    return isLinked && asset.ownership === ownership ? [] : [{ asset, request: { ownership, contractId } }];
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
      failures.push({ assetName: asset.name, error });
    }
  }
  return { assets: assets.map((asset) => savedAssets.get(asset.id) ?? asset), failures };
}

function isPositiveAmount(text: string): boolean {
  return AMOUNT.test(text.trim()) && Number(text) > 0;
}

function isEmptyOr(pattern: RegExp, text: string): boolean {
  return text.trim() === '' || pattern.test(text.trim());
}

function toNumber(text: string): number | null {
  return text.trim() === '' ? null : Number(text);
}

function toText(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}
