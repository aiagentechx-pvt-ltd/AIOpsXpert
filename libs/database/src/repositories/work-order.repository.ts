import { In, Repository } from 'typeorm';
import type {
  Inspection,
  InspectionItem,
  WorkOrder,
  WorkOrderAsset,
  WorkOrderHistory,
  WorkOrderRepository,
} from '@aiopsxpert/domain';
import { WorkOrderPriority } from '@aiopsxpert/domain';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';
import { WorkOrderAssetEntity, WorkOrderEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';

export class TypeOrmWorkOrderRepository implements WorkOrderRepository {
  constructor(
    private readonly workOrderRepo: Repository<WorkOrderEntity>,
    private readonly workOrderAssetRepo: Repository<WorkOrderAssetEntity>,
    private readonly workOrderHistoryRepo: Repository<WorkOrderHistoryEntity>,
    private readonly inspectionRepo: Repository<InspectionEntity>,
    private readonly inspectionItemRepo: Repository<InspectionItemEntity>,
  ) {}

  async saveWorkOrder(workOrder: WorkOrder): Promise<WorkOrder> {
    const entity = this.workOrderRepo.create(workOrder as Partial<WorkOrderEntity>);
    const saved = await this.workOrderRepo.save(entity);
    return this.toDomainWorkOrder(saved);
  }

  async findById(tenantId: string, id: string): Promise<WorkOrder | null> {
    const entity = await this.workOrderRepo.findOne({ where: { tenantId, id } });
    return entity ? this.toDomainWorkOrder(entity) : null;
  }

  async listWorkOrders(tenantId: string): Promise<WorkOrder[]> {
    const entities = await this.workOrderRepo.find({ where: { tenantId } });
    return entities.map((entity) => this.toDomainWorkOrder(entity));
  }

  async saveWorkOrderAsset(asset: WorkOrderAsset): Promise<WorkOrderAsset> {
    const entity = this.workOrderAssetRepo.create(asset as Partial<WorkOrderAssetEntity>);
    const saved = await this.workOrderAssetRepo.save(entity);
    return this.toDomainWorkOrderAsset(saved);
  }

  async listWorkOrderAssetsByWorkOrderId(tenantId: string, workOrderId: string): Promise<WorkOrderAsset[]> {
    const entities = await this.workOrderAssetRepo.find({ where: { tenantId, workOrderId } });
    return entities.map((entity) => this.toDomainWorkOrderAsset(entity));
  }

  async listWorkOrderAssetsByAssetId(tenantId: string, assetId: string): Promise<WorkOrderAsset[]> {
    const entities = await this.workOrderAssetRepo.find({ where: { tenantId, assetId } });
    return entities.map((entity) => this.toDomainWorkOrderAsset(entity));
  }

  async saveWorkOrderHistory(history: WorkOrderHistory): Promise<WorkOrderHistory> {
    const entity = this.workOrderHistoryRepo.create({
      ...history,
      createdAt: history.timestamp,
    } as Partial<WorkOrderHistoryEntity>);
    const saved = await this.workOrderHistoryRepo.save(entity);
    return this.toDomainWorkOrderHistory(saved);
  }

  async listWorkOrderHistory(tenantId: string, workOrderId: string): Promise<WorkOrderHistory[]> {
    const entities = await this.workOrderHistoryRepo.find({ where: { tenantId, workOrderId } });
    return entities.map((entity) => this.toDomainWorkOrderHistory(entity));
  }

  /**
   * History of many work orders in one query. Each id is one query parameter, and PostgreSQL
   * allows 65,535 of them in a query, shared with the other filters.
   */
  async listHistoryByWorkOrders(tenantId: string, workOrderIds: string[]): Promise<WorkOrderHistory[]> {
    if (workOrderIds.length === 0) return [];
    const entities = await this.workOrderHistoryRepo.find({ where: { tenantId, workOrderId: In(workOrderIds) } });
    return entities.map((entity) => this.toDomainWorkOrderHistory(entity));
  }

  async saveInspection(
    inspection: Inspection,
    items: InspectionItem[],
  ): Promise<{ inspection: Inspection; items: InspectionItem[] }> {
    const inspectionEntity = this.inspectionRepo.create({
      ...inspection,
      createdAt: inspection.inspectedAt,
    } as Partial<InspectionEntity>);
    const savedInspection = await this.inspectionRepo.save(inspectionEntity);

    const itemEntities = items.map((item) =>
      this.inspectionItemRepo.create({
        ...item,
        inspectionId: savedInspection.id,
      } as Partial<InspectionItemEntity>),
    );

    const savedItems = await this.inspectionItemRepo.save(itemEntities);

    return {
      inspection: this.toDomainInspection(savedInspection),
      items: savedItems.map((item) => this.toDomainInspectionItem(item)),
    };
  }

  async listInspections(tenantId: string, workOrderId: string): Promise<Array<Inspection & { items: InspectionItem[] }>> {
    const inspections = await this.inspectionRepo.find({ where: { tenantId, workOrderId } });
    if (inspections.length === 0) {
      return [];
    }

    const inspectionIds = inspections.map((inspection) => inspection.id);
    const items = await this.inspectionItemRepo.find({ where: { tenantId, inspectionId: In(inspectionIds) } });

    const itemsByInspection = new Map<string, InspectionItem[]>();
    items.forEach((item) => {
      const list = itemsByInspection.get(item.inspectionId) || [];
      list.push(this.toDomainInspectionItem(item));
      itemsByInspection.set(item.inspectionId, list);
    });

    return inspections.map((inspection) => ({
      ...this.toDomainInspection(inspection),
      items: itemsByInspection.get(inspection.id) ?? [],
    }));
  }

  async listRecentHistory(tenantId: string, limit: number): Promise<WorkOrderHistory[]> {
    const entities = await this.workOrderHistoryRepo.find({
      where: { tenantId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return entities.map((entity) => this.toDomainWorkOrderHistory(entity));
  }

  async countActiveWorkOrders(tenantId: string, siteId?: string): Promise<number> {
    const statuses = ['draft', 'created', 'assigned', 'in_progress', 'paused', 'reopened'];
    return this.workOrderRepo.count({
      where: {
        tenantId,
        ...(siteId && { siteId }),
        status: In(statuses),
      },
    });
  }

  async countSlaWarnings(tenantId: string): Promise<number> {
    // For now, count critical work orders as warnings (as done in previous stub)
    // In a real system, this would use a proper SLA calculation query
    return this.workOrderRepo.count({
      where: {
        tenantId,
        priority: WorkOrderPriority.Critical,
        status: In(['created', 'assigned', 'in_progress']),
      },
    });
  }

  async save(workOrder: WorkOrder): Promise<WorkOrder> {
    return this.saveWorkOrder(workOrder);
  }

  async findByTenant(
    tenantId: string,
    options?: { skip?: number; take?: number },
  ): Promise<{ items: WorkOrder[]; total: number }> {
    const [entities, total] = await this.workOrderRepo.findAndCount({
      where: { tenantId },
      take: options?.take ?? 20,
      skip: options?.skip ?? 0,
      order: { createdAt: 'DESC' },
    });

    return {
      items: entities.map((e) => this.toDomainWorkOrder(e)),
      total,
    };
  }

  async calculateSlaCompliance(tenantId: string, from?: Date, to?: Date): Promise<{ totalCompleted: number }> {
    const where: any = { tenantId, status: In(['completed', 'approved']) };
    // In a real implementation we would filter by date range
    const totalCompleted = await this.workOrderRepo.count({ where });

    return { totalCompleted };
  }

  async listActiveWorkOrdersForDashboard(tenantId: string, limit: number, siteId?: string): Promise<WorkOrder[]> {
    const statuses = ['created', 'assigned', 'in_progress', 'paused', 'reopened'];
    const entities = await this.workOrderRepo.find({
      where: {
        tenantId,
        ...(siteId && { siteId }),
        status: In(statuses),
      },
      order: { priority: 'DESC', createdAt: 'DESC' },
      take: limit,
    });
    return entities.map((e) => this.toDomainWorkOrder(e));
  }

  async findByCreatedBy(tenantId: string, userId: string): Promise<WorkOrder[]> {
    const entities = await this.workOrderRepo.find({
      where: { tenantId, createdBy: userId },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => this.toDomainWorkOrder(e));
  }

  async findByAsset(tenantId: string, assetId: string): Promise<WorkOrder[]> {
    const assetEntities = await this.workOrderAssetRepo.find({
      where: { tenantId, assetId },
      select: ['workOrderId'],
    });

    if (assetEntities.length === 0) return [];
    const workOrderIds = assetEntities.map((a: WorkOrderAssetEntity) => a.workOrderId);

    const entities = await this.workOrderRepo.find({
      where: { tenantId, id: In(workOrderIds) },
      order: { createdAt: 'DESC' },
    });

    return entities.map((e) => this.toDomainWorkOrder(e));
  }

  private toDomainWorkOrder(entity: WorkOrderEntity): WorkOrder {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      siteId: entity.siteId,
      title: entity.title,
      description: entity.description,
      type: entity.type,
      priority: entity.priority,
      status: entity.status,
      createdBy: entity.createdBy ?? '',
      createdAt: entity.createdAt,
      assignedAt: entity.assignedAt,
      startedAt: entity.startedAt,
      completedAt: entity.completedAt,
      approvedAt: entity.approvedAt,
      reopenedAt: entity.reopenedAt,
      reassignmentCount: entity.reassignmentCount,
      progressPercentage: entity.progressPercentage,
      completionRemarks: entity.completionRemarks,
      actualBreakdownReason: entity.actualBreakdownReason,
      breakdownReasonId: entity.breakdownReasonId ?? undefined,
      completionPhotoUrls: entity.completionPhotoUrls,
      reviewRating: entity.reviewRating,
      reviewComment: entity.reviewComment,
      reviewedBy: entity.reviewedBy,
      reviewedAt: entity.reviewedAt,
      version: entity.version,
    };
  }

  private toDomainWorkOrderAsset(entity: WorkOrderAssetEntity): WorkOrderAsset {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      workOrderId: entity.workOrderId,
      assetId: entity.assetId,
    };
  }

  private toDomainWorkOrderHistory(entity: WorkOrderHistoryEntity): WorkOrderHistory {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      workOrderId: entity.workOrderId,
      eventType: entity.eventType,
      fromUserId: entity.fromUserId,
      toUserId: entity.toUserId,
      reason: entity.reason,
      timestamp: entity.createdAt,
      metadata: entity.metadata as any,
    };
  }

  private toDomainInspection(entity: InspectionEntity): Inspection {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      workOrderId: entity.workOrderId,
      assetId: entity.assetId,
      inspectorId: entity.inspectorId,
      inspectedAt: entity.createdAt ?? new Date(),
      status: entity.status,
      remarks: entity.remarks,
      items: [], // Will be populated by the caller if needed
    };
  }

  private toDomainInspectionItem(entity: InspectionItemEntity): InspectionItem {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      inspectionId: entity.inspectionId,
      name: entity.name,
      status: entity.status,
    };
  }
}
