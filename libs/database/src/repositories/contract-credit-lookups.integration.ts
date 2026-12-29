import {
  AssetOwnership,
  AssetStatus,
  AssetType,
  ContractCoverageType,
  ContractCreditModel,
  ServiceContract,
  ServiceContractType,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppDataSource } from '../data-source';
import { AssetEntity } from '../entities/asset.entity';
import { ServiceContractEntity, VendorEntity } from '../entities/contract.entity';
import { TypeOrmUnitOfWork } from '../typeorm-unit-of-work';
import { TypeOrmAssetRepository } from './typeorm-asset.repository';
import { TypeOrmProcurementRepository } from './typeorm-procurement.repository';

/** What a vendor credit reads: contract amounts, and assets and contracts by id. Needs DATABASE_URL to name a migrated database. */
describe('Contract credit lookups', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let assetRepo: TypeOrmAssetRepository;
  let procurementRepo: TypeOrmProcurementRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    assetRepo = new TypeOrmAssetRepository(AppDataSource.getRepository(AssetEntity));
    procurementRepo = new TypeOrmProcurementRepository(
      AppDataSource.getRepository(VendorEntity),
      AppDataSource.getRepository(ServiceContractEntity),
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(ServiceContractEntity).delete({ tenantId });
      await AppDataSource.getRepository(AssetEntity).delete({ tenantId });
    }
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function storedAssetId(tenantId = TENANT_A): Promise<string> {
    const id = uuidv4();
    await assetRepo.save({
      id,
      tenantId,
      name: `Pump ${id}`,
      categoryId: 'pumps',
      assetType: AssetType.Machine,
      serialNumber: `SN-${id}`,
      siteId: 'site-1',
      status: AssetStatus.Active,
      mobility: 'fixed',
      deployment: 'indoor',
      ownership: AssetOwnership.Owned,
      requiresCalibration: false,
      calibrationStatus: 'ok',
      gpsEnabled: false,
    });
    return id;
  }

  async function storedContractId(overrides: Partial<ServiceContract> = {}): Promise<string> {
    const id = uuidv4();
    await procurementRepo.saveContract({
      id,
      tenantId: TENANT_A,
      contractType: ServiceContractType.Amc,
      vendorId: uuidv4(),
      contractNumber: `AMC-${id}`,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      coverageType: ContractCoverageType.Full,
      autoRenew: false,
      isActive: true,
      creditModel: ContractCreditModel.None,
      ...overrides,
    });
    return id;
  }

  it('#391 TC1 a stored contract gives its amounts as numbers', async () => {
    const id = await storedContractId({ costPerPeriod: 60000.5, creditUnitAmount: 2500, creditCapPerMonth: 0 });

    const contract = await procurementRepo.findContractById(TENANT_A, id);

    expect(contract?.costPerPeriod).toBe(60000.5);
    expect(contract?.creditUnitAmount).toBe(2500);
    expect(contract?.creditCapPerMonth).toBe(0);
  });

  it('#391 TC2 a contract without credit terms has no amounts', async () => {
    const id = await storedContractId();

    const contract = await procurementRepo.findContractById(TENANT_A, id);

    expect(contract?.id).toBe(id);
    expect(contract?.costPerPeriod).toBeUndefined();
    expect(contract?.creditUnitAmount).toBeUndefined();
    expect(contract?.creditCapPerMonth).toBeUndefined();
  });

  it('#391 TC3 assets and contracts load together by id', async () => {
    const assetIds = [await storedAssetId(), await storedAssetId()];
    const contractIds = [await storedContractId(), await storedContractId()];
    // Neither is asked for, so neither may be returned.
    await storedAssetId();
    await storedContractId();

    const assets = await assetRepo.findByIds(TENANT_A, assetIds);
    const contracts = await procurementRepo.findContractsByIds(TENANT_A, contractIds);

    expect(assets.map(({ id }) => id).sort()).toEqual([...assetIds].sort());
    expect(contracts.map(({ id }) => id).sort()).toEqual([...contractIds].sort());
  });

  it('#391 assets read by id include one saved in the same unit of work', async () => {
    const assets = await new TypeOrmUnitOfWork(AppDataSource).runInTransaction(async () => {
      const assetId = await storedAssetId();
      return assetRepo.findByIds(TENANT_A, [assetId]);
    });

    expect(assets).toHaveLength(1);
  });

  it("#391 TC4 lookups by id never return deleted rows or another tenant's rows", async () => {
    const [currentAssetId, deletedAssetId] = [await storedAssetId(), await storedAssetId()];
    const [currentContractId, deletedContractId] = [await storedContractId(), await storedContractId()];
    await assetRepo.softDelete(TENANT_A, deletedAssetId);
    await AppDataSource.getRepository(ServiceContractEntity).update({ id: deletedContractId }, { isDeleted: true });
    const assetIdOfB = await storedAssetId(TENANT_B);
    const contractIdOfB = await storedContractId({ tenantId: TENANT_B });
    const unknownId = uuidv4();

    const assets = await assetRepo.findByIds(TENANT_A, [currentAssetId, deletedAssetId, assetIdOfB, unknownId]);
    const contracts = await procurementRepo.findContractsByIds(TENANT_A, [
      currentContractId,
      deletedContractId,
      contractIdOfB,
      unknownId,
    ]);

    expect(assets.map(({ id }) => id)).toEqual([currentAssetId]);
    expect(contracts.map(({ id }) => id)).toEqual([currentContractId]);
  });

  it('#391 TC5 an empty list of ids returns nothing', async () => {
    const assetFind = vi.spyOn(AppDataSource.getRepository(AssetEntity), 'find');
    const contractFind = vi.spyOn(AppDataSource.getRepository(ServiceContractEntity), 'find');

    expect(await assetRepo.findByIds(TENANT_A, [])).toEqual([]);
    expect(await procurementRepo.findContractsByIds(TENANT_A, [])).toEqual([]);

    expect(assetFind).not.toHaveBeenCalled();
    expect(contractFind).not.toHaveBeenCalled();
  });
});
