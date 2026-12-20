import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { TypeOrmMaterialCategoryRepository, TypeOrmMaterialMasterRepository } from './typeorm-material.repository';
import { TypeOrmStockLotRepository } from './typeorm-warehouse.repository';
import { MaterialCategoryEntity, MaterialMasterEntity } from '../entities/material.entity';
import { StockLotEntity } from '../entities/warehouse.entity';

describe('Tenant Isolation Integration (Warehouse & Material)', () => {
  // tenantId is a `uuid` column (both tenant base entities) — must be real UUIDs, not arbitrary strings.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let categoryRepo: TypeOrmMaterialCategoryRepository;
  let materialRepo: TypeOrmMaterialMasterRepository;
  let stockLotRepo: TypeOrmStockLotRepository;

  let materialIdA: string;
  let materialIdB: string;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    categoryRepo = new TypeOrmMaterialCategoryRepository(AppDataSource.getRepository(MaterialCategoryEntity));
    materialRepo = new TypeOrmMaterialMasterRepository(AppDataSource.getRepository(MaterialMasterEntity));
    stockLotRepo = new TypeOrmStockLotRepository(AppDataSource.getRepository(StockLotEntity));

    materialIdA = await seedTenantData(TENANT_A);
    materialIdB = await seedTenantData(TENANT_B);
  });

  afterAll(async () => {
    await AppDataSource.getRepository(StockLotEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(StockLotEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(MaterialMasterEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(MaterialMasterEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(MaterialCategoryEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(MaterialCategoryEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function seedTenantData(tenantId: string): Promise<string> {
    const category = await categoryRepo.create({
      tenantId,
      name: `General - ${tenantId}`,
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
      name: `Steel Sheet - ${tenantId}`,
      materialType: 'raw_material',
      materialCategoryId: category.id,
      baseUnitOfMeasure: 'kg',
      hasVariants: false,
      requiresBatch: false,
      status: 'active',
    });

    for (let i = 0; i < 3; i++) {
      await stockLotRepo.create({
        id: uuidv4(),
        tenantId,
        materialId: material.id,
        warehouseType: 'rm',
        quantityOnHand: 100,
        reservedQuantity: 0,
        qualityStatus: 'unrestricted',
        status: 'open',
      } as any);
    }

    return material.id;
  }

  describe('MaterialMasterRepository isolation', () => {
    it('returns only Tenant A materials, never Tenant B', async () => {
      const materials = await materialRepo.findByTenant(TENANT_A);
      expect(materials.length).toBe(1);
      materials.forEach((m) => expect(m.tenantId).toBe(TENANT_A));
    });

    it('does not find Tenant B material when queried under Tenant A', async () => {
      const found = await materialRepo.findById(TENANT_A, materialIdB);
      expect(found).toBeNull();
    });
  });

  describe('StockLotRepository isolation', () => {
    it('returns only Tenant B lots for its own material', async () => {
      const lots = await stockLotRepo.findByMaterial(TENANT_B, materialIdB);
      expect(lots.length).toBe(3);
      lots.forEach((lot) => expect(lot.tenantId).toBe(TENANT_B));
    });

    it('never returns Tenant A lots when querying pick candidates under Tenant B', async () => {
      const candidates = await stockLotRepo.findPickCandidates(TENANT_B, materialIdA);
      expect(candidates.length).toBe(0);
    });
  });
});
