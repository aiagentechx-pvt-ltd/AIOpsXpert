import {
  EntityNotFoundError,
  SparePart,
  SparePartRepository,
  SparePartUsage,
  SparePartUsageRepository,
  ValidationError,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

export class InventoryService {
  constructor(
    private readonly partRepo: SparePartRepository,
    private readonly usageRepo: SparePartUsageRepository,
  ) {}

  /**
   * Records part usage for a task and deducts stock. An unknown part or too little stock is refused before anything changes.
   */
  async consumePart(tenantId: string, taskId: string, partId: string, quantity: number, usedBy: string): Promise<SparePartUsage> {
    const part = await this.partRepo.findById(tenantId, partId);
    if (!part) throw new EntityNotFoundError('SparePart', partId);

    if (part.currentStock < quantity) {
      throw new ValidationError(
        `Insufficient stock for part ${part.name}. Available: ${part.currentStock}, Requested: ${quantity}`,
      );
    }

    // 1. Deduct stock
    const updatedPart = await this.partRepo.adjustStock(tenantId, partId, -quantity);

    // 2. Record usage
    const usage: SparePartUsage = {
      // Ids are plain uuids, never createId('<prefix>'): the spare_part_usage table stores id as uuid.
      id: createId(),
      tenantId,
      woTaskId: taskId,
      sparePartId: partId,
      quantity,
      unitCostAtTimeOfUse: part.unitCost,
      totalCost: part.unitCost * quantity,
      usedBy,
      usedAt: new Date(),
    };

    return this.usageRepo.logUsage(usage);
  }

  /**
   * Gets alerts for parts that have fallen below reorder points.
   */
  async getReorderAlerts(tenantId: string): Promise<SparePart[]> {
    const parts = await this.partRepo.findByTenant(tenantId);
    return parts.filter((p) => p.isActive && p.currentStock <= p.reorderPoint);
  }

  /**
   * Restocks parts (e.g., from PO receipt).
   */
  async restock(tenantId: string, partId: string, quantity: number): Promise<SparePart> {
    return this.partRepo.adjustStock(tenantId, partId, quantity);
  }

  /**
   * Calculates total part cost for a work order.
   */
  async getWorkOrderPartsCost(tenantId: string, workOrderId: string): Promise<number> {
    const usages = await this.usageRepo.findByWorkOrder(tenantId, workOrderId);
    return usages.reduce((sum: number, u: SparePartUsage) => sum + u.totalCost, 0);
  }
}
