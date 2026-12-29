/**
 * When a breakdown exceeded the repair time of a vendor contract (`resolutionSlaMinutes`):
 * - only a breakdown that is completed or approved and has a completion time can breach a contract;
 * - the contract is active, has a repair time and was in force on the UTC day the work order was raised, its first and
 *   last day included;
 * - only a rented, leased or AMC asset that names the contract is covered by it;
 * - a work order breaches a contract once, however many of its assets the contract covers;
 * - time runs on the clock from raised to completed. Pauses and the contract's grace period are not taken off:
 *   `ContractCreditEngine` subtracts the grace period.
 */
import { ServiceContract, WorkOrder, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';
import { addMinutes, minutesBetween } from '@aiopsxpert/utils';
import { ContractCreditAssetSnapshot, ELIGIBLE_OWNERSHIPS } from './contract-credit.engine';

const FINISHED_STATUSES: ReadonlySet<WorkOrderStatus> = new Set([WorkOrderStatus.Completed, WorkOrderStatus.Approved]);

/** A work order with its assets and their contracts, all of one tenant. */
export interface ContractSlaBreachInput {
  workOrder: WorkOrder;
  assets: ContractCreditAssetSnapshot[];
  contracts: ServiceContract[];
}

export interface ContractSlaBreach {
  contractId: string;
  /** The covered asset whose id sorts first, when the contract covers several assets of the work order. */
  assetId: string;
  /** When the contract's repair time ran out. */
  breachStartedAt: Date;
  /** When the work order was completed. */
  breachEndedAt: Date;
  /** Rounded to the nearest minute, so a repair less than 30 seconds late is no breach. */
  breachMinutes: number;
}

/** The contracts whose repair time the work order exceeded, in the order they were given. */
export function findContractSlaBreaches(input: ContractSlaBreachInput): ContractSlaBreach[] {
  const { workOrder, assets, contracts } = input;
  const breachEndedAt = workOrder.completedAt;
  if (!breachEndedAt || workOrder.type !== WorkOrderType.Breakdown || !FINISHED_STATUSES.has(workOrder.status)) {
    return [];
  }

  return contracts.flatMap((contract) => {
    const repairMinutes = contract.resolutionSlaMinutes ?? 0;
    const assetId = firstCoveredAssetId(contract, assets);
    if (!assetId || repairMinutes <= 0 || !contract.isActive || !isInForceOn(contract, workOrder.createdAt)) {
      return [];
    }

    const breachStartedAt = addMinutes(workOrder.createdAt, repairMinutes);
    // Both dates are set, so `?? 0` only satisfies the type.
    const breachMinutes = minutesBetween(breachStartedAt, breachEndedAt) ?? 0;
    return breachMinutes > 0 ? [{ contractId: contract.id, assetId, breachStartedAt, breachEndedAt, breachMinutes }] : [];
  });
}

function firstCoveredAssetId(contract: ServiceContract, assets: ContractCreditAssetSnapshot[]): string | undefined {
  return assets
    .filter((asset) => ELIGIBLE_OWNERSHIPS.has(asset.ownership) && asset.ownershipContractRef === contract.id)
    .map((asset) => asset.id)
    .sort((a, b) => a.localeCompare(b))
    .at(0);
}

/** Compares days, not times: the end date is midnight, and the whole last day still counts. */
function isInForceOn(contract: ServiceContract, time: Date): boolean {
  const day = utcDay(time);
  return utcDay(contract.startDate) <= day && day <= utcDay(contract.endDate);
}

/** The UTC day as `YYYY-MM-DD`. Contract dates can arrive as text, because the driver returns `date` columns that way. */
function utcDay(value: Date | string): string {
  return new Date(value).toISOString().slice(0, 10);
}
