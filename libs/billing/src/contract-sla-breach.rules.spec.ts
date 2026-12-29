import { describe, expect, it } from 'vitest';
import {
  AssetOwnership,
  ContractCoverageType,
  ContractCreditModel,
  ServiceContract,
  ServiceContractType,
  WorkOrder,
  WorkOrderPriority,
  WorkOrderStatus,
  WorkOrderType,
} from '@aiopsxpert/domain';
import { addMinutes } from '@aiopsxpert/utils';
import type { ContractCreditAssetSnapshot } from './contract-credit.engine';
import { ContractSlaBreach, findContractSlaBreaches } from './contract-sla-breach.rules';

const TENANT = 't-1';
const CONTRACT_ID = 'ctr-1';
const ASSET_ID = 'asset-1';
const RAISED_AT = new Date('2026-05-20T08:00:00Z');
const REPAIR_TIME_MINUTES = 1440;

function makeContract(overrides: Partial<ServiceContract> = {}): ServiceContract {
  return {
    id: CONTRACT_ID,
    tenantId: TENANT,
    vendorId: 'vendor-1',
    contractType: ServiceContractType.Amc,
    contractNumber: 'CTR-2026-001',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-12-31'),
    coverageType: ContractCoverageType.PartsAndLabor,
    resolutionSlaMinutes: REPAIR_TIME_MINUTES,
    autoRenew: false,
    isActive: true,
    creditModel: ContractCreditModel.ProRataHours,
    ...overrides,
  };
}

function makeAsset(overrides: Partial<ContractCreditAssetSnapshot> = {}): ContractCreditAssetSnapshot {
  return { id: ASSET_ID, ownership: AssetOwnership.Amc, ownershipContractRef: CONTRACT_ID, ...overrides };
}

/** A breakdown repaired six hours later than the contract allows, unless the overrides say otherwise. */
function makeBreakdown(overrides: Partial<WorkOrder> = {}): WorkOrder {
  return {
    id: 'wo-1',
    tenantId: TENANT,
    siteId: 'site-1',
    type: WorkOrderType.Breakdown,
    priority: WorkOrderPriority.High,
    status: WorkOrderStatus.Completed,
    createdBy: 'user-1',
    createdAt: RAISED_AT,
    completedAt: addMinutes(RAISED_AT, 1800),
    reassignmentCount: 0,
    progressPercentage: 100,
    version: 1,
    ...overrides,
  };
}

function breachesOf(workOrder: WorkOrder, contract = makeContract(), asset = makeAsset()): ContractSlaBreach[] {
  return findContractSlaBreaches({ workOrder, assets: [asset], contracts: [contract] });
}

/** A late breakdown that was raised at the given time. */
function breakdownRaisedAt(time: string): WorkOrder {
  const createdAt = new Date(time);
  return makeBreakdown({ createdAt, completedAt: addMinutes(createdAt, 1800) });
}

describe('findContractSlaBreaches', () => {
  it('#392 TC1 a late repair is a breach of the minutes over the contract', () => {
    // The credit engine subtracts the grace period, so it must not be taken off here too.
    const contract = makeContract({ gracePeriodMinutes: 60 });

    expect(breachesOf(makeBreakdown(), contract)).toEqual([
      {
        contractId: CONTRACT_ID,
        assetId: ASSET_ID,
        breachStartedAt: new Date('2026-05-21T08:00:00Z'),
        breachEndedAt: new Date('2026-05-21T14:00:00Z'),
        breachMinutes: 360,
      },
    ]);
  });

  it.each([1440, 1439])('#392 TC2 a repair within the contract time is not a breach (%i minutes)', (minutes) => {
    expect(breachesOf(makeBreakdown({ completedAt: addMinutes(RAISED_AT, minutes) }))).toEqual([]);
  });

  describe('#392 TC3 only a finished breakdown can breach a contract', () => {
    it.each([WorkOrderStatus.Completed, WorkOrderStatus.Approved])('%s breaches', (status) => {
      expect(breachesOf(makeBreakdown({ status }))).toHaveLength(1);
    });

    it.each([
      ['another type of work order', { type: WorkOrderType.Maintenance }],
      ['a breakdown in progress', { status: WorkOrderStatus.InProgress }],
      ['a reopened breakdown', { status: WorkOrderStatus.Reopened }],
      ['a cancelled breakdown', { status: WorkOrderStatus.Cancelled }],
      ['no completion time', { completedAt: undefined }],
    ])('%s does not', (_case, overrides) => {
      expect(breachesOf(makeBreakdown(overrides))).toEqual([]);
    });
  });

  describe('#392 TC4 only a contract in force with a repair time can be breached', () => {
    it.each([
      ['an inactive contract', { isActive: false }],
      ['no repair time', { resolutionSlaMinutes: undefined }],
      ['a repair time of 0', { resolutionSlaMinutes: 0 }],
    ])('%s is not breached', (_case, overrides) => {
      expect(breachesOf(makeBreakdown(), makeContract(overrides))).toEqual([]);
    });

    // The database driver can return a date column as text.
    const contractWithTextDates = Object.assign(makeContract(), { startDate: '2026-01-01', endDate: '2026-12-31' });

    it.each([
      ['dates', makeContract()],
      ['text', contractWithTextDates],
    ])('the first and the last day count, with the contract dates as %s', (_case, contract) => {
      expect(breachesOf(breakdownRaisedAt('2025-12-31T23:30:00Z'), contract)).toEqual([]);
      expect(breachesOf(breakdownRaisedAt('2026-01-01T00:00:00Z'), contract)).toHaveLength(1);
      expect(breachesOf(breakdownRaisedAt('2026-12-31T23:30:00Z'), contract)).toHaveLength(1);
      expect(breachesOf(breakdownRaisedAt('2027-01-01T00:00:00Z'), contract)).toEqual([]);
    });
  });

  describe('#392 TC5 only covered assets count', () => {
    it.each([
      ['an owned asset', { ownership: AssetOwnership.Owned }],
      ['a franchised asset', { ownership: AssetOwnership.Franchised }],
      ['an asset of another contract', { ownershipContractRef: 'ctr-other' }],
      ['an asset without a contract', { ownershipContractRef: undefined }],
    ])('%s causes no breach', (_case, overrides) => {
      expect(breachesOf(makeBreakdown(), makeContract(), makeAsset(overrides))).toEqual([]);
    });
  });

  it('#392 TC6 each contract is breached once per work order', () => {
    const breaches = findContractSlaBreaches({
      workOrder: makeBreakdown(),
      assets: [
        makeAsset({ id: 'asset-4', ownershipContractRef: 'ctr-2' }),
        makeAsset({ id: 'asset-3' }),
        makeAsset({ id: 'asset-2' }),
        makeAsset({ id: 'asset-1', ownership: AssetOwnership.Owned }),
      ],
      contracts: [makeContract(), makeContract({ id: 'ctr-2' })],
    });

    expect(breaches.map(({ contractId, assetId }) => ({ contractId, assetId }))).toEqual([
      { contractId: CONTRACT_ID, assetId: 'asset-2' },
      { contractId: 'ctr-2', assetId: 'asset-4' },
    ]);
  });
});
