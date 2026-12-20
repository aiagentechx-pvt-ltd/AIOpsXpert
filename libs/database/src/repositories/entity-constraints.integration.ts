import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { TypeOrmMaterialCategoryRepository, TypeOrmMaterialMasterRepository } from './typeorm-material.repository';
import { TypeOrmStockLotRepository } from './typeorm-warehouse.repository';
import { MaterialCategoryEntity, MaterialMasterEntity } from '../entities/material.entity';
import { StockLotEntity } from '../entities/warehouse.entity';

describe('Unique constraints declared on entities keep their tenant scoping (#25)', () => {
  // tenantId is a `uuid` column, so both tenants must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const RFID_TAG = `RFID-${uuidv4()}`;

  let stockLotRepo: TypeOrmStockLotRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    stockLotRepo = new TypeOrmStockLotRepository(AppDataSource.getRepository(StockLotEntity));
  });

  afterAll(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(StockLotEntity).delete({ tenantId });
      await AppDataSource.getRepository(MaterialMasterEntity).delete({ tenantId });
      await AppDataSource.getRepository(MaterialCategoryEntity).delete({ tenantId });
    }
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function createMaterial(tenantId: string): Promise<string> {
    const categoryRepo = new TypeOrmMaterialCategoryRepository(AppDataSource.getRepository(MaterialCategoryEntity));
    const materialRepo = new TypeOrmMaterialMasterRepository(AppDataSource.getRepository(MaterialMasterEntity));
    const category = await categoryRepo.create({
      tenantId,
      name: `Packaging - ${tenantId}`,
      industryType: 'general',
      defaultHasVariants: false,
      defaultRequiresBatch: false,
      defaultReceiptStatus: 'unrestricted',
      regulatoryApprovals: [],
      isActive: true,
    });
    const material = await materialRepo.create({
      tenantId,
      materialCode: `MAT-${tenantId}`,
      name: 'Blister foil',
      materialType: 'raw_material',
      materialCategoryId: category.id,
      baseUnitOfMeasure: 'kg',
      hasVariants: false,
      requiresBatch: false,
      status: 'active',
    });
    return material.id;
  }

  function createStockLotWithSharedRfid(tenantId: string, materialId: string) {
    return stockLotRepo.create({
      tenantId,
      materialId,
      warehouseType: 'rm',
      quantityOnHand: 10,
      reservedQuantity: 0,
      qualityStatus: 'unrestricted',
      status: 'open',
      rfidTagId: RFID_TAG,
    });
  }

  it('#25 TC2 two tenants may reuse a stock lot RFID tag but one tenant may not', async () => {
    const materialIdA = await createMaterial(TENANT_A);
    const materialIdB = await createMaterial(TENANT_B);

    await createStockLotWithSharedRfid(TENANT_A, materialIdA);
    const otherTenantLot = await createStockLotWithSharedRfid(TENANT_B, materialIdB);

    expect(otherTenantLot.rfidTagId).toBe(RFID_TAG);
    await expect(createStockLotWithSharedRfid(TENANT_A, materialIdA)).rejects.toThrow(/uq_stock_lot_tenant_rfid/);
  });
});
