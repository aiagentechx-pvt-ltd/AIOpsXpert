import { Injectable, Inject } from '@nestjs/common';
import { 
  SPARE_PART_REPOSITORY, 
  SPARE_PART_USAGE_REPOSITORY,
  PARTS_INDENT_REPOSITORY,
  SparePartRepository,
  SparePartUsageRepository,
  PartsIndentRepository,
  SparePartUsage,
  PartsIndent,
  PartsIndentStatus,
  TenantContext,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class InventoryService {
  constructor(
    @Inject(SPARE_PART_REPOSITORY)
    private readonly sparePartRepo: SparePartRepository,
    @Inject(SPARE_PART_USAGE_REPOSITORY)
    private readonly usageRepo: SparePartUsageRepository,
    @Inject(PARTS_INDENT_REPOSITORY)
    private readonly partsIndentRepo: PartsIndentRepository,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listParts() {
    return this.sparePartRepo.findByTenant(this.tenantId);
  }

  async getPart(id: string) {
    const part = await this.sparePartRepo.findById(this.tenantId, id);
    if (!part) throw new EntityNotFoundError('SparePart', id);
    return part;
  }

  async createPart(data: any) {
    return this.sparePartRepo.create({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId,
      isActive: true
    });
  }

  async updatePart(id: string, updates: any) {
    return this.sparePartRepo.update(this.tenantId, id, updates);
  }

  async logUsage(data: { 
    woTaskId: string; 
    sparePartId: string; 
    quantity: number; 
    usedBy: string;
  }): Promise<SparePartUsage> {
    const tenantId = this.tenantId;
    const part = await this.getPart(data.sparePartId);

    if (part.currentStock < data.quantity) {
      throw new Error(`Insufficient stock: available=${part.currentStock}, requested=${data.quantity}`);
    }
    
    const usage: SparePartUsage = {
      id: uuidv4(),
      tenantId,
      woTaskId: data.woTaskId,
      sparePartId: data.sparePartId,
      quantity: data.quantity,
      unitCostAtTimeOfUse: part.unitCost,
      totalCost: part.unitCost * data.quantity,
      usedBy: data.usedBy,
      usedAt: new Date()
    };

    // 1. Log usage via correct interface method
    const saved = await this.usageRepo.logUsage(usage);

    // 2. Adjust stock (negative delta to deduct)
    await this.sparePartRepo.adjustStock(tenantId, data.sparePartId, -data.quantity);

    return saved;
  }

  async getLowStockAlerts() {
    return this.sparePartRepo.findLowStock(this.tenantId);
  }

  async getMetrics() {
    const parts = await this.listParts();
    
    const totalValue = parts.reduce((sum, p) => sum + (p.currentStock * p.unitCost), 0);
    const lowStockCount = parts.filter(p => p.currentStock > 0 && p.currentStock <= p.minStock).length;
    const outOfStockCount = parts.filter(p => p.currentStock <= 0).length;

    // A real implementation would sum up recent usages from SparePartUsageRepository
    const consumptionMtd = 450; // Stubbed for MVP
    
    return {
      totalValue,
      lowStockCount,
      outOfStockCount,
      consumptionMtd
    };
  }

  // ===== PARTS INDENT / REQUEST =====

  async createIndent(data: {
    workOrderId: string;
    taskId?: string;
    requestedBy: string;
    items: { partId: string; requestedQuantity: number }[];
    notes?: string;
  }): Promise<PartsIndent> {
    const indent: PartsIndent = {
      id: uuidv4(),
      tenantId: this.tenantId,
      workOrderId: data.workOrderId,
      taskId: data.taskId,
      requestedBy: data.requestedBy,
      requestedAt: new Date(),
      items: data.items.map(item => ({
        id: uuidv4(),
        partId: item.partId,
        quantityRequested: item.requestedQuantity,
        quantityIssued: 0
      })),
      status: PartsIndentStatus.Pending,
      notes: data.notes,
    };
    return this.partsIndentRepo.save(indent);
  }

  async listIndents(): Promise<PartsIndent[]> {
    return this.partsIndentRepo.findByTenant(this.tenantId);
  }

  async listIndentsByWorkOrder(workOrderId: string): Promise<PartsIndent[]> {
    return this.partsIndentRepo.findByWorkOrder(this.tenantId, workOrderId);
  }

  async listPendingIndents(): Promise<PartsIndent[]> {
    return this.partsIndentRepo.findPendingByTenant(this.tenantId);
  }

  async getIndent(id: string): Promise<PartsIndent> {
    const indent = await this.partsIndentRepo.findById(this.tenantId, id);
    if (!indent) throw new EntityNotFoundError('PartsIndent', id);
    return indent;
  }

  async approveIndent(id: string, approvedBy: string): Promise<PartsIndent> {
    const indent = await this.getIndent(id);
    if (indent.status !== PartsIndentStatus.Pending) {
      throw new Error(`Cannot approve indent in status: ${indent.status}`);
    }
    return this.partsIndentRepo.save({
      ...indent,
      status: PartsIndentStatus.Approved,
      approvedBy,
      approvedAt: new Date(),
    });
  }

  async rejectIndent(id: string, rejectedBy: string, reason: string): Promise<PartsIndent> {
    const indent = await this.getIndent(id);
    if (indent.status !== PartsIndentStatus.Pending) {
      throw new Error(`Cannot reject indent in status: ${indent.status}`);
    }
    return this.partsIndentRepo.save({
      ...indent,
      status: PartsIndentStatus.Rejected,
      approvedBy: rejectedBy,
      rejectedReason: reason,
    });
  }
}
