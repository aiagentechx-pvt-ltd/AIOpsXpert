import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { AuditEngine } from '@aiopsxpert/audit';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import type { Asset, AssetRepository, ProcurementRepository, ServiceContract, UnitOfWork } from '@aiopsxpert/domain';
import {
  AssetOwnership,
  AssetStatus,
  AssetType,
  EntityNotFoundError,
  TenantContext,
  UnauthorizedError,
  ValidationError,
} from '@aiopsxpert/domain';
import { PermissionGuard } from '../../common/guards/auth.guard';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { AssetContractService } from './asset-contract.service';
import { AssetController } from './asset.controller';
import type { AssetService } from './asset.service';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
const ADMIN_USER_ID = 'user-admin';
const CONTRACT_A = 'contract-a';
const CONTRACT_B = 'contract-b';

const PRESS_A: Asset = {
  id: 'press-a',
  tenantId: TENANT_A,
  name: 'Press',
  categoryId: 'presses',
  assetType: AssetType.Machine,
  serialNumber: 'SN-1',
  siteId: 'site-1',
  status: AssetStatus.Active,
  mobility: 'fixed',
  deployment: 'indoor',
  ownership: AssetOwnership.Leased,
  requiresCalibration: false,
  calibrationStatus: 'ok',
  gpsEnabled: false,
};
const LINKED_PRESS_A: Asset = { ...PRESS_A, id: 'linked-press-a', ownershipContractRef: CONTRACT_A };
const PRESS_B: Asset = { ...PRESS_A, id: 'press-b', tenantId: TENANT_B };

interface SetUpOptions {
  isSignedIn?: boolean;
  auditIsDown?: boolean;
}

function setUp({ isSignedIn = true, auditIsDown = false }: SetUpOptions = {}) {
  let storedAssets = [PRESS_A, LINKED_PRESS_A, PRESS_B];
  const findAsset = (tenantId: string, id: string) =>
    storedAssets.find((asset) => asset.tenantId === tenantId && asset.id === id) ?? null;

  const assetRepo: Partial<AssetRepository> = {
    findByIdForUpdate: async (tenantId, id) => findAsset(tenantId, id),
    save: async (saved) => {
      storedAssets = storedAssets.map((asset) => (asset.id === saved.id ? saved : asset));
      return saved;
    },
  };
  const contracts = [
    { id: CONTRACT_A, tenantId: TENANT_A } as ServiceContract,
    { id: CONTRACT_B, tenantId: TENANT_B } as ServiceContract,
  ];
  const procurementRepo: Partial<ProcurementRepository> = {
    findContractById: async (tenantId, id) =>
      // The database finds an id in capitals too.
      contracts.find((contract) => contract.tenantId === tenantId && contract.id === id.toLowerCase()) ?? null,
  };
  const auditLogRepo = new InMemoryAuditLogRepository();
  if (auditIsDown) auditLogRepo.save = () => Promise.reject(new Error('Audit row refused'));
  /** Puts the assets back when the work fails, as a rolled back transaction does. */
  const unitOfWork: UnitOfWork = {
    runInTransaction: async (work) => {
      const assetsBefore = storedAssets;
      try {
        return await work();
      } catch (error) {
        storedAssets = assetsBefore;
        throw error;
      }
    },
  };
  const assetService: Partial<AssetService> = {
    getAsset: async (id): Promise<AssetResponseDto> => {
      const asset = findAsset(TENANT_A, id);
      if (!asset) throw new Error(`Asset ${id} is not stored`);
      return { ...asset, version: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
    },
  };

  const service = new AssetContractService(
    assetRepo as AssetRepository,
    procurementRepo as ProcurementRepository,
    assetService as AssetService,
    new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine()),
    TenantContext.create({ tenantId: TENANT_A, userId: isSignedIn ? ADMIN_USER_ID : undefined }),
    unitOfWork,
  );
  return { service, auditRows: auditLogRepo.saved, readAssets: () => storedAssets };
}

/** Runs the permission guard for the route, as a user holding the given permissions. */
function runPermissionGuard(permissions: string[]): boolean {
  const request = { tenantContext: TenantContext.create({ tenantId: TENANT_A, userId: ADMIN_USER_ID, permissions }) };
  const routeCall = new ExecutionContextHost([request], AssetController, AssetController.prototype.linkContract);
  return new PermissionGuard(new Reflector()).canActivate(routeCall);
}

describe('Linking an asset to its service contract', () => {
  it('#395 TC1 a leased asset is linked to its contract', async () => {
    const { service, auditRows } = setUp();

    const answer = await service.link(PRESS_A.id, { ownership: AssetOwnership.Leased, contractId: CONTRACT_A });

    expect(answer).toMatchObject({ id: PRESS_A.id, ownership: 'leased', ownershipContractRef: CONTRACT_A });
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({
      tenantId: TENANT_A,
      entityType: 'ASSET',
      entityId: PRESS_A.id,
      action: 'UPDATE',
      userId: ADMIN_USER_ID,
      changes: {
        old: { ownership: 'leased', contractId: null },
        new: { ownership: 'leased', contractId: CONTRACT_A },
      },
    });
  });

  it.each([AssetOwnership.Owned, AssetOwnership.Franchised])('#395 TC2 an %s asset has no contract', async (ownership) => {
    const { service, auditRows } = setUp();

    const answer = await service.link(LINKED_PRESS_A.id, { ownership, contractId: null });

    expect(answer.ownership).toBe(ownership);
    expect(answer.ownershipContractRef).toBeUndefined();
    expect(auditRows.map((row) => row.changes)).toEqual([
      { old: { ownership: 'leased', contractId: CONTRACT_A }, new: { ownership, contractId: null } },
    ]);
  });

  it.each([AssetOwnership.Owned, AssetOwnership.Franchised])(
    '#395 TC3 an %s asset with a contract is refused',
    async (ownership) => {
      const { service, auditRows, readAssets } = setUp();

      const refused = service.link(PRESS_A.id, { ownership, contractId: CONTRACT_A });

      await expect(refused).rejects.toBeInstanceOf(ValidationError);
      expect(readAssets()).toEqual([PRESS_A, LINKED_PRESS_A, PRESS_B]);
      expect(auditRows).toEqual([]);
    },
  );

  it.each([
    { what: "another tenant's contract", assetId: PRESS_A.id, contractId: CONTRACT_B },
    { what: "another tenant's asset", assetId: PRESS_B.id, contractId: CONTRACT_A },
  ])('#395 TC4 $what is not found', async ({ assetId, contractId }) => {
    const { service, auditRows, readAssets } = setUp();

    const refused = service.link(assetId, { ownership: AssetOwnership.Leased, contractId });

    await expect(refused).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(readAssets()).toEqual([PRESS_A, LINKED_PRESS_A, PRESS_B]);
    expect(auditRows).toEqual([]);
  });

  it('#395 TC5 only an admin links a contract', () => {
    expect(() => runPermissionGuard(['work-order:read'])).toThrow(ForbiddenException);
    expect(runPermissionGuard(['settings:manage'])).toBe(true);
  });

  it('#395 a contract id in capitals is stored as the contract has it', async () => {
    const { service } = setUp();

    const answer = await service.link(PRESS_A.id, {
      ownership: AssetOwnership.Leased,
      contractId: CONTRACT_A.toUpperCase(),
    });

    expect(answer.ownershipContractRef).toBe(CONTRACT_A);
  });

  it('#395 sending the stored values again writes no audit row', async () => {
    const { service, auditRows } = setUp();

    await service.link(LINKED_PRESS_A.id, { ownership: LINKED_PRESS_A.ownership, contractId: CONTRACT_A });

    expect(auditRows).toEqual([]);
  });

  it('#395 the asset does not change when its audit row cannot be written', async () => {
    const { service, readAssets } = setUp({ auditIsDown: true });

    const failed = service.link(PRESS_A.id, { ownership: AssetOwnership.Leased, contractId: CONTRACT_A });

    await expect(failed).rejects.toThrow('Audit row refused');
    expect(readAssets()).toEqual([PRESS_A, LINKED_PRESS_A, PRESS_B]);
  });

  it('#395 a token without a user id cannot link a contract', async () => {
    const { service } = setUp({ isSignedIn: false });

    const refused = service.link(PRESS_A.id, { ownership: AssetOwnership.Leased, contractId: CONTRACT_A });

    await expect(refused).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
