import { describe, expect, it, vi, beforeEach } from 'vitest';
import { InventoryService } from './inventory.service';
import { validate as isUuid } from 'uuid';
import { EntityNotFoundError, SparePart, ValidationError } from '@aiopsxpert/domain';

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
    it('#316 TC1 a consumed part takes stock and logs its usage with a plain uuid', async () => {
      const mockPart: Partial<SparePart> = { id: 'p1', currentStock: 10, unitCost: 5, name: 'Widget' };
      partRepo.findById.mockResolvedValue(mockPart);
      partRepo.adjustStock.mockResolvedValue({ ...mockPart, currentStock: 8 });
      usageRepo.logUsage.mockImplementation((usage: any) => usage);

      const usage = await service.consumePart('t1', 'task1', 'p1', 2, 'user1');

      expect(usage.totalCost).toBe(10);
      expect(partRepo.adjustStock).toHaveBeenCalledWith('t1', 'p1', -2);
      expect(usageRepo.logUsage).toHaveBeenCalledTimes(1);
      const [loggedUsage] = usageRepo.logUsage.mock.calls[0];
      expect(isUuid(loggedUsage.id)).toBe(true);
      expect(loggedUsage).toMatchObject({ tenantId: 't1', woTaskId: 'task1', sparePartId: 'p1', quantity: 2 });
    });

    it('#374 TC1 too little stock is refused with both numbers', async () => {
      partRepo.findById.mockResolvedValue({ id: 'p1', currentStock: 2, name: 'Widget' });

      await expect(service.consumePart('t1', 'task1', 'p1', 3, 'user1')).rejects.toThrow(
        new ValidationError('Insufficient stock for part Widget. Available: 2, Requested: 3'),
      );

      expect(partRepo.adjustStock).not.toHaveBeenCalled();
      expect(usageRepo.logUsage).not.toHaveBeenCalled();
    });

    it('#374 TC2 an unknown part is refused as not found', async () => {
      partRepo.findById.mockResolvedValue(null);

      await expect(service.consumePart('t1', 'task1', 'p-unknown', 2, 'user1')).rejects.toThrow(
        new EntityNotFoundError('SparePart', 'p-unknown'),
      );

      expect(partRepo.adjustStock).not.toHaveBeenCalled();
      expect(usageRepo.logUsage).not.toHaveBeenCalled();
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
