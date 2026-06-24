import { describe, expect, it, vi, beforeEach } from 'vitest';
import { InventoryService } from './inventory.service';
import { SparePartRepository, SparePartUsageRepository, SparePart } from '@aiopsxpert/domain';

describe('InventoryService', () => {
  let partRepo: any;
  let usageRepo: any;
  let service: InventoryService;

  beforeEach(() => {
    partRepo = {
      findById: vi.fn(),
      findByTenant: vi.fn(),
      adjustStock: vi.fn(),
    };
    usageRepo = {
      logUsage: vi.fn(),
      findByWorkOrder: vi.fn(),
    };
    service = new InventoryService(partRepo as any, usageRepo as any);
  });

  describe('consumePart', () => {
    it('consumes part and logs usage if stock is sufficient', async () => {
      const mockPart: Partial<SparePart> = { id: 'p1', currentStock: 10, unitCost: 5, name: 'Widget' };
      partRepo.findById.mockResolvedValue(mockPart);
      partRepo.adjustStock.mockResolvedValue({ ...mockPart, currentStock: 8 });
      usageRepo.logUsage.mockImplementation((usage: any) => usage);

      const usage = await service.consumePart('t1', 'task1', 'p1', 2, 'user1');

      expect(usage.sparePartId).toBe('p1');
      expect(usage.quantity).toBe(2);
      expect(usage.totalCost).toBe(10);
      expect(partRepo.adjustStock).toHaveBeenCalledWith('t1', 'p1', -2);
      expect(usageRepo.logUsage).toHaveBeenCalled();
    });

    it('throws error if stock is insufficient', async () => {
      const mockPart: Partial<SparePart> = { id: 'p1', currentStock: 1, name: 'Widget' };
      partRepo.findById.mockResolvedValue(mockPart);

      await expect(service.consumePart('t1', 'task1', 'p1', 2, 'user1')).rejects.toThrow(/Insufficient stock/);
    });

    it('throws error if part not found', async () => {
      partRepo.findById.mockResolvedValue(null);
      await expect(service.consumePart('t1', 'task1', 'invalid', 2, 'user1')).rejects.toThrow(/not found/);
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
      expect(alerts.map(a => a.id)).toEqual(['p2', 'p3']);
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
