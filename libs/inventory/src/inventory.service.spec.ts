import { describe, expect, it, vi, beforeEach } from 'vitest';
import { InventoryService } from './inventory.service';
import { validate as isUuid } from 'uuid';
import { EntityNotFoundError, InsufficientStockError, SparePart, SparePartUsage, ValidationError } from '@aiopsxpert/domain';

describe('InventoryService', () => {
  let partRepo: any;
  let usageRepo: any;
  let service: InventoryService;

  beforeEach(() => {
    partRepo = {
      findById: vi.fn(),
      findByTenant: vi.fn(),
      adjustStock: vi.fn(),
      takeStock: vi.fn(),
    };
    usageRepo = {
      logUsage: vi.fn(),
      findByWorkOrder: vi.fn(),
    };
    service = new InventoryService(partRepo as any, usageRepo as any, { runInTransaction: (work) => work() });
  });

  describe('consumePart', () => {
    it('#316 TC1 a consumed part takes stock and logs its usage with a plain uuid', async () => {
      const mockPart: Partial<SparePart> = { id: 'p1', currentStock: 10, unitCost: 5, name: 'Widget' };
      partRepo.takeStock.mockResolvedValue({ ...mockPart, currentStock: 8 });
      usageRepo.logUsage.mockImplementation((usage: any) => usage);

      const usage = await service.consumePart('t1', 'task1', 'p1', 2, 'user1');

      expect(usage.totalCost).toBe(10);
      expect(partRepo.takeStock).toHaveBeenCalledWith('t1', 'p1', 2);
      expect(usageRepo.logUsage).toHaveBeenCalledTimes(1);
      const [loggedUsage] = usageRepo.logUsage.mock.calls[0];
      expect(isUuid(loggedUsage.id)).toBe(true);
      expect(loggedUsage).toMatchObject({ tenantId: 't1', woTaskId: 'task1', sparePartId: 'p1', quantity: 2 });
    });

    it('#374 TC1 too little stock is refused with both numbers', async () => {
      partRepo.takeStock.mockResolvedValue(null);
      partRepo.findById.mockResolvedValue({ id: 'p1', currentStock: 2, name: 'Widget' });

      await expect(service.consumePart('t1', 'task1', 'p1', 3, 'user1')).rejects.toThrow(
        new InsufficientStockError('Widget', 3, 2),
      );

      expect(usageRepo.logUsage).not.toHaveBeenCalled();
    });

    it('#374 TC2 an unknown part is refused as not found', async () => {
      partRepo.takeStock.mockResolvedValue(null);
      partRepo.findById.mockResolvedValue(null);

      await expect(service.consumePart('t1', 'task1', 'p-unknown', 2, 'user1')).rejects.toThrow(
        new EntityNotFoundError('SparePart', 'p-unknown'),
      );

      expect(usageRepo.logUsage).not.toHaveBeenCalled();
    });
  });

  describe('consumeParts', () => {
    const TASK = { tenantId: 't1', taskId: 'task1', usedBy: 'user1' };
    const BELT = { id: 'part-a', name: 'Belt', unitCost: 5 };
    const SEAL = { id: 'part-b', name: 'Seal', unitCost: 2 };

    /** Two parts with their stock. Like the database, a unit of work that fails leaves the stock and the usages as they were. */
    function warehouseWith(startStock: { belts: number; seals: number }) {
      let stock = new Map([
        [BELT.id, startStock.belts],
        [SEAL.id, startStock.seals],
      ]);
      let usages: SparePartUsage[] = [];

      partRepo.findById.mockImplementation(async (_tenantId: string, id: string) => {
        const part = [BELT, SEAL].find((known) => known.id === id);
        return part ? { ...part, currentStock: stock.get(id) } : null;
      });
      partRepo.takeStock.mockImplementation(async (tenantId: string, id: string, quantity: number) => {
        const inStock = stock.get(id) ?? 0;
        if (inStock < quantity) return null;
        stock.set(id, inStock - quantity);
        return partRepo.findById(tenantId, id);
      });
      usageRepo.logUsage.mockImplementation(async (usage: SparePartUsage) => {
        usages.push(usage);
        return usage;
      });
      const unitOfWork = {
        async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
          const before = { stock: new Map(stock), usages: [...usages] };
          try {
            return await work();
          } catch (error) {
            ({ stock, usages } = before);
            throw error;
          }
        },
      };
      return {
        inventory: new InventoryService(partRepo, usageRepo, unitOfWork),
        readStock: () => ({ belts: stock.get(BELT.id), seals: stock.get(SEAL.id) }),
        readUsages: () => usages,
      };
    }

    it('#420 TC1 one refused part takes none', async () => {
      const { inventory, readStock, readUsages } = warehouseWith({ belts: 5, seals: 1 });
      const parts = [
        { partId: BELT.id, quantity: 2 },
        { partId: SEAL.id, quantity: 3 },
      ];

      await expect(inventory.consumeParts({ ...TASK, parts })).rejects.toThrow(
        new InsufficientStockError('Seal', 3, 1),
      );

      // The belts were taken before the seals were refused.
      expect(partRepo.takeStock).toHaveBeenCalledWith('t1', BELT.id, 2);
      expect(readStock()).toEqual({ belts: 5, seals: 1 });
      expect(readUsages()).toEqual([]);
    });

    it('#420 TC2 all parts are taken once', async () => {
      const { inventory, readStock, readUsages } = warehouseWith({ belts: 5, seals: 4 });
      const parts = [
        { partId: SEAL.id, quantity: 3 },
        { partId: BELT.id, quantity: 2 },
      ];

      const answer = await inventory.consumeParts({ ...TASK, parts });

      expect(readStock()).toEqual({ belts: 3, seals: 1 });
      expect(answer).toEqual(readUsages());
      // In the order of their ids, whatever the order of the request.
      expect(answer).toEqual([
        expect.objectContaining({ sparePartId: BELT.id, quantity: 2, totalCost: 10, usedBy: 'user1' }),
        expect.objectContaining({ sparePartId: SEAL.id, quantity: 3, totalCost: 6, usedBy: 'user1' }),
      ]);
    });

    it.each([
      { case: 'the same way', secondId: BELT.id },
      { case: 'in capital letters', secondId: BELT.id.toUpperCase() },
    ])('#420 TC3 a part named twice counts as the sum: the second time $case', async ({ secondId }) => {
      const parts = [
        { partId: BELT.id, quantity: 2 },
        { partId: secondId, quantity: 3 },
      ];

      const tooFew = warehouseWith({ belts: 4, seals: 0 });
      await expect(tooFew.inventory.consumeParts({ ...TASK, parts })).rejects.toThrow(
        new InsufficientStockError('Belt', 5, 4),
      );
      expect(tooFew.readStock().belts).toBe(4);

      const enough = warehouseWith({ belts: 5, seals: 0 });
      await enough.inventory.consumeParts({ ...TASK, parts });
      expect(enough.readStock().belts).toBe(0);
      expect(enough.readUsages()).toEqual([expect.objectContaining({ sparePartId: BELT.id, quantity: 5 })]);
    });

    it('#420 TC3 a sum of fractions is exact', async () => {
      const { inventory, readUsages } = warehouseWith({ belts: 0.3, seals: 0 });
      const parts = [
        { partId: BELT.id, quantity: 0.1 },
        { partId: BELT.id, quantity: 0.2 },
      ];

      await inventory.consumeParts({ ...TASK, parts });

      expect(readUsages()).toEqual([expect.objectContaining({ quantity: 0.3 })]);
    });

    it.each([{ quantity: 0 }, { quantity: -1 }, { quantity: Number.NaN }, { quantity: Number.POSITIVE_INFINITY }])(
      '#420 TC4 a quantity of $quantity is refused',
      async ({ quantity }) => {
        const { inventory, readUsages } = warehouseWith({ belts: 5, seals: 5 });
        // The sum of the belts is above 0, but each quantity counts by itself.
        const parts = [
          { partId: BELT.id, quantity: 2 },
          { partId: BELT.id, quantity },
        ];

        await expect(inventory.consumeParts({ ...TASK, parts })).rejects.toThrow(ValidationError);

        expect(partRepo.takeStock).not.toHaveBeenCalled();
        expect(readUsages()).toEqual([]);
      },
    );

    it('#420 a deleted part is refused as not found', async () => {
      const { inventory } = warehouseWith({ belts: 5, seals: 5 });
      partRepo.takeStock.mockResolvedValue(null);

      await expect(inventory.consumeParts({ ...TASK, parts: [{ partId: BELT.id, quantity: 2 }] })).rejects.toThrow(
        new EntityNotFoundError('SparePart', BELT.id),
      );
    });
  });

  describe('getReorderAlerts', () => {
    it('returns active parts below or equal to reorder point', async () => {
      const mockParts = [
        { id: 'p1', currentStock: 10, reorderPoint: 5, isActive: true },
        { id: 'p2', currentStock: 4, reorderPoint: 5, isActive: true }, // Alert
        { id: 'p3', currentStock: 5, reorderPoint: 5, isActive: true }, // Alert
        { id: 'p4', currentStock: 2, reorderPoint: 5, isActive: false }, // Inactive, ignore
      ];
      partRepo.findByTenant.mockResolvedValue(mockParts);

      const alerts = await service.getReorderAlerts('t1');
      expect(alerts.length).toBe(2);
      expect(alerts.map((a) => a.id)).toEqual(['p2', 'p3']);
    });
  });

  describe('restock', () => {
    it('adjusts stock positively', async () => {
      partRepo.adjustStock.mockResolvedValue({ id: 'p1', currentStock: 10 });
      const result = await service.restock('t1', 'p1', 5);
      expect(partRepo.adjustStock).toHaveBeenCalledWith('t1', 'p1', 5);
      expect(result.currentStock).toBe(10);
    });
  });
});
