import {
  EntityNotFoundError,
  InsufficientStockError,
  SparePart,
  SparePartRepository,
  SparePartUsage,
  SparePartUsageRepository,
  UnitOfWork,
  ValidationError,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

/**
 * A sum keeps this many digits. Numbers here are exact to 15, so this drops the error of an addition and nothing else:
 * 0.1 + 0.2 is a little more than 0.3 and would be refused with 0.3 in stock.
 */
const QUANTITY_DIGITS = 12;

interface ConsumedPart {
  partId: string;
  quantity: number;
}

interface PartsConsumption {
  tenantId: string;
  taskId: string;
  parts: ConsumedPart[];
  usedBy: string;
}

export class InventoryService {
  constructor(
    private readonly partRepo: SparePartRepository,
    private readonly usageRepo: SparePartUsageRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Takes one part for a task, as `consumeParts` does. */
  async consumePart(tenantId: string, taskId: string, partId: string, quantity: number, usedBy: string): Promise<SparePartUsage> {
    const [usage] = await this.consumeParts({ tenantId, taskId, parts: [{ partId, quantity }], usedBy });
    return usage;
  }

  /**
   * Takes the parts of a task from stock and records their usage. When one is refused, none is taken.
   * A part that is named twice is taken once, with the sum.
   */
  async consumeParts({ tenantId, taskId, parts, usedBy }: PartsConsumption): Promise<SparePartUsage[]> {
    const partsToTake = sumByPart(parts);
    // Only repositories that use `inUnitOfWork` (libs/database) are rolled back. Both repositories used here do.
    return this.unitOfWork.runInTransaction(async () => {
      const usages: SparePartUsage[] = [];
      for (const { partId, quantity } of partsToTake) {
        const part = await this.takePart(tenantId, partId, quantity);
        const usage = await this.usageRepo.logUsage({
          // Ids are plain uuids, never createId('<prefix>'): the spare_part_usage table stores id as uuid.
          id: createId(),
          tenantId,
          woTaskId: taskId,
          sparePartId: part.id,
          quantity,
          unitCostAtTimeOfUse: part.unitCost,
          totalCost: part.unitCost * quantity,
          usedBy,
          usedAt: new Date(),
        });
        usages.push(usage);
      }
      return usages;
    });
  }

  /** Lowers the stock of a part, or refuses an unknown part and too little stock. */
  private async takePart(tenantId: string, partId: string, quantity: number): Promise<SparePart> {
    const takenPart = await this.partRepo.takeStock(tenantId, partId, quantity);
    if (takenPart) return takenPart;

    const part = await this.partRepo.findById(tenantId, partId);
    // `takeStock` also refuses a deleted part, which `findById` still returns. So enough stock here means deleted.
    const isDeleted = part !== null && part.currentStock >= quantity;
    if (!part || isDeleted) throw new EntityNotFoundError('SparePart', partId);
    throw new InsufficientStockError(part.name, quantity, part.currentStock);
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

/** Each part once, with the sum of its quantities, in the order of the ids. */
function sumByPart(parts: ConsumedPart[]): ConsumedPart[] {
  const quantityByPart = new Map<string, number>();
  for (const { partId, quantity } of parts) {
    // The request class only checks that it is a number.
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new ValidationError(`The quantity of part ${partId} must be above 0`);
    }
    // The database finds a part whatever the case of its id.
    const id = partId.toLowerCase();
    const sum = (quantityByPart.get(id) ?? 0) + quantity;
    quantityByPart.set(id, Number(sum.toPrecision(QUANTITY_DIGITS)));
  }
  const summedParts = [...quantityByPart].map(([partId, quantity]) => ({ partId, quantity }));
  // One order for everyone, so that two tasks that take the same parts never wait for each other.
  return summedParts.sort((a, b) => (a.partId < b.partId ? -1 : 1));
}
