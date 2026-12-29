import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ValidationError } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { SparePartUsageEntity } from '../entities/spare-part-usage.entity';
import { SparePartEntity } from '../entities/spare-part.entity';
import { TypeOrmUnitOfWork } from '../typeorm-unit-of-work';
import { TypeOrmSparePartUsageRepository } from './typeorm-spare-part-usage.repository';
import { TypeOrmSparePartRepository } from './typeorm-spare-part.repository';

/** Two calls started together can still run one after the other, so the race is run several times. */
const RACE_ROUNDS = 10;

/** Taking spare parts from stock. Needs DATABASE_URL to name a migrated database. */
describe('Spare part stock', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  let partRepo: TypeOrmSparePartRepository;
  let usageRepo: TypeOrmSparePartUsageRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    partRepo = new TypeOrmSparePartRepository(AppDataSource.getRepository(SparePartEntity));
    usageRepo = new TypeOrmSparePartUsageRepository(AppDataSource.getRepository(SparePartUsageEntity));
  });

  afterEach(async () => {
    await AppDataSource.getRepository(SparePartUsageEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(SparePartEntity).delete({ tenantId: TENANT_A });
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  /** Returns the id of a new part of tenant A. */
  async function storedPart(currentStock: number): Promise<string> {
    const { id } = await partRepo.create({
      id: uuidv4(),
      tenantId: TENANT_A,
      name: 'Bearing',
      partNumber: 'BRG-1',
      category: 'bearings',
      siteId: uuidv4(),
      currentStock,
      minStock: 0,
      maxStock: 100,
      unitCost: 250,
      unitOfMeasure: 'piece',
      reorderPoint: 0,
      leadTimeDays: 1,
      isActive: true,
    });
    return id;
  }

  async function stockOf(id: string): Promise<number | undefined> {
    return (await partRepo.findById(TENANT_A, id))?.currentStock;
  }

  it('#419 TC1 the last piece is taken once', async () => {
    for (let round = 0; round < RACE_ROUNDS; round++) {
      const partId = await storedPart(1);

      const answers = await Promise.all([partRepo.takeStock(TENANT_A, partId, 1), partRepo.takeStock(TENANT_A, partId, 1)]);

      expect(answers).toContain(null);
      expect(answers).toContainEqual(expect.objectContaining({ id: partId, currentStock: 0 }));
      expect(await stockOf(partId)).toBe(0);
    }
  });

  it('#419 TC2 a failed unit of work takes nothing', async () => {
    const [bearingId, sealId] = [await storedPart(5), await storedPart(5)];
    let usageId: string | undefined;

    const work = new TypeOrmUnitOfWork(AppDataSource).runInTransaction(async () => {
      await partRepo.takeStock(TENANT_A, bearingId, 2);
      await partRepo.adjustStock(TENANT_A, sealId, -3);
      // The unit of work sees what it took so far.
      expect([await stockOf(bearingId), await stockOf(sealId)]).toEqual([3, 2]);
      const usage = await usageRepo.logUsage({
        id: uuidv4(),
        tenantId: TENANT_A,
        woTaskId: uuidv4(),
        sparePartId: bearingId,
        quantity: 2,
        unitCostAtTimeOfUse: 250,
        totalCost: 500,
        usedBy: 'user-1',
        usedAt: new Date(),
      });
      usageId = usage.id;
      throw new Error('the third part is short');
    });

    await expect(work).rejects.toThrow('the third part is short');
    expect([await stockOf(bearingId), await stockOf(sealId)]).toEqual([5, 5]);
    expect(usageId).toBeDefined();
    expect(await AppDataSource.getRepository(SparePartUsageEntity).countBy({ tenantId: TENANT_A, id: usageId })).toBe(0);
  });

  it("#419 TC3 another tenant's stock is left alone", async () => {
    const partId = await storedPart(5);

    expect(await partRepo.takeStock(TENANT_B, partId, 1)).toBeNull();
    await expect(partRepo.adjustStock(TENANT_B, partId, -1)).rejects.toThrow('SparePart not found');
    expect(await stockOf(partId)).toBe(5);
  });

  it('#419 a fraction can be taken, and more than what is left cannot', async () => {
    const oilId = await storedPart(2.5);

    expect(await partRepo.takeStock(TENANT_A, oilId, 1.75)).toMatchObject({ currentStock: 0.75 });
    expect(await partRepo.takeStock(TENANT_A, oilId, 1)).toBeNull();
    expect(await stockOf(oilId)).toBe(0.75);
  });

  it('#419 a deleted part is not taken', async () => {
    const partId = await storedPart(5);
    await AppDataSource.getRepository(SparePartEntity).update({ tenantId: TENANT_A, id: partId }, { isDeleted: true });

    expect(await partRepo.takeStock(TENANT_A, partId, 1)).toBeNull();
  });

  it('#419 an adjustment adds to the stock or lowers it', async () => {
    const partId = await storedPart(5);

    expect(await partRepo.adjustStock(TENANT_A, partId, 2.5)).toMatchObject({ currentStock: 7.5 });
    expect(await partRepo.adjustStock(TENANT_A, partId, -7)).toMatchObject({ currentStock: 0.5 });
  });

  it.each([NaN, Infinity])('#419 an adjustment by %s is refused', async (quantityDelta) => {
    const partId = await storedPart(5);

    await expect(partRepo.adjustStock(TENANT_A, partId, quantityDelta)).rejects.toThrow(ValidationError);
    expect(await stockOf(partId)).toBe(5);
  });
});
