import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import {
  ContractCoverageType,
  ContractCreditModel,
  ServiceContract,
  ServiceContractType,
  Vendor,
} from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmProcurementRepository } from './typeorm-procurement.repository';
import { ServiceContractEntity, VendorEntity } from '../entities/contract.entity';

describe('Tenant Isolation Integration (Procurement)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const SHARED_ASSET_ID = uuidv4();
  const SHARED_VENDOR_CODE = 'VC-001';

  let procurementRepo: TypeOrmProcurementRepository;
  let contractOfB: ServiceContract;

  function vendorFor(tenantId: string, vendorCode: string): Vendor {
    return {
      id: uuidv4(),
      tenantId,
      name: `Vendor ${vendorCode}`,
      vendorCode,
      isInternal: false,
      isActive: true,
    };
  }

  function contractFor(tenantId: string, vendorId: string): ServiceContract {
    return {
      id: uuidv4(),
      tenantId,
      assetId: SHARED_ASSET_ID,
      contractType: ServiceContractType.Amc,
      vendorId,
      contractNumber: `AMC-${tenantId.slice(0, 8)}`,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      coverageType: ContractCoverageType.Full,
      autoRenew: false,
      isActive: true,
      creditModel: ContractCreditModel.None,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    procurementRepo = new TypeOrmProcurementRepository(
      AppDataSource.getRepository(VendorEntity),
      AppDataSource.getRepository(ServiceContractEntity),
    );

    const vendorOfA = await procurementRepo.saveVendor(vendorFor(TENANT_A, SHARED_VENDOR_CODE));
    const vendorOfB = await procurementRepo.saveVendor(vendorFor(TENANT_B, SHARED_VENDOR_CODE));
    await procurementRepo.saveContract(contractFor(TENANT_A, vendorOfA.id));
    contractOfB = await procurementRepo.saveContract(contractFor(TENANT_B, vendorOfB.id));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(ServiceContractEntity).delete({ tenantId });
      await AppDataSource.getRepository(VendorEntity).delete({ tenantId });
    }

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it("#14 TC3 tenant A cannot read tenant B's vendors or contracts", async () => {
    const vendorsOfA = await procurementRepo.findAllVendors(TENANT_A);
    const contractOfBAsSeenByA = await procurementRepo.findContractById(TENANT_A, contractOfB.id);
    const contractsOnSharedAssetForA = await procurementRepo.findContractsByAsset(TENANT_A, SHARED_ASSET_ID);

    expect(vendorsOfA).toHaveLength(1);
    expect(vendorsOfA[0].tenantId).toBe(TENANT_A);
    expect(contractOfBAsSeenByA).toBeNull();
    expect(contractsOnSharedAssetForA).toHaveLength(1);
    expect(contractsOnSharedAssetForA[0].tenantId).toBe(TENANT_A);
  });

  it('#14 TC3b a vendor code is unique within a tenant but not across tenants', async () => {
    // beforeAll stored SHARED_VENDOR_CODE for both tenants, so the same code in two tenants is allowed.
    await expect(procurementRepo.saveVendor(vendorFor(TENANT_A, SHARED_VENDOR_CODE))).rejects.toThrow(
      /uq_vendor_tenant_code/,
    );

    const vendorsOfB = await procurementRepo.findAllVendors(TENANT_B);
    expect(vendorsOfB.map((vendor) => vendor.vendorCode)).toEqual([SHARED_VENDOR_CODE]);
  });
});
