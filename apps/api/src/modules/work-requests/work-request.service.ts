import { Inject, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import {
  WorkRequest,
  WorkRequestStatus,
  WorkRequestRepository,
  WORK_REQUEST_REPOSITORY,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrder,
  WorkOrderType,
  WorkOrderPriority,
  WorkOrderStatus,
  EVENT_BUS,
  StandardEventType,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  TenantContext,
  EntityNotFoundError,
  ASSET_REPOSITORY,
  AssetRepository,
  SITE_REPOSITORY,
  SiteRepository,
  ValidationError,
} from '@aiopsxpert/domain';
import { EventBus } from '@aiopsxpert/event-bus';
import { CreateWorkRequestRequest, UpdateWorkRequestStatusRequest } from '@aiopsxpert/api-contracts';
import { v4 as uuidv4 } from 'uuid';
import { EMAIL_TRANSPORT, EmailTransport } from '@aiopsxpert/domain';

@Injectable()
export class WorkRequestService {
  constructor(
    @Inject(WORK_REQUEST_REPOSITORY)
    private readonly workRequestRepo: WorkRequestRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly workOrderRepo: WorkOrderRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(EMAIL_TRANSPORT)
    private readonly emailTransport: EmailTransport,
    @Inject(SITE_REPOSITORY)
    private readonly siteRepo: SiteRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async create(dto: CreateWorkRequestRequest): Promise<WorkRequest> {
    const tenantId = this.tenantId;
    const { siteId, assetId } = await this.requireSiteAndAsset(tenantId, dto);

    const duplicateWarning = assetId ? await this.findDuplicateOpenWorkOrder(tenantId, assetId) : undefined;

    const workRequest: WorkRequest = {
      id: uuidv4(),
      tenantId,
      title: dto.title,
      description: dto.description,
      requestedBy: dto.requestedBy,
      requestedAt: new Date(),
      priority: dto.priority,
      status: WorkRequestStatus.Submitted,
      assetId,
      siteId,
      photoUrls: dto.photoUrls || [],
      category: dto.category,
      duplicateWorkOrderId: duplicateWarning?.id,
    };

    const created = await this.workRequestRepo.create(workRequest);

    if (duplicateWarning) {
      await this.eventBus.publish({
        tenantId,
        eventType: 'WorkRequestDuplicateWarning',
        sourceSystem: 'mms-api',
        payload: {
          workRequestId: created.id,
          existingWorkOrderId: duplicateWarning.id,
          assetId: assetId || null,
        },
        correlationId: uuidv4(),
      });
    }

    return created;
  }

  /**
   * Refuses a site or an asset that the tenant does not have. An id that is not a uuid is one of those: the HTTP routes
   * refuse it earlier, but for any other caller the database would fail on it.
   *
   * Returns the ids as the database holds them. The database finds a row whatever the case of the id, but the search
   * for an open work order compares the id as text.
   */
  private async requireSiteAndAsset(
    tenantId: string,
    request: Pick<CreateWorkRequestRequest, 'siteId' | 'assetId'>,
  ): Promise<{ siteId: string; assetId?: string }> {
    const { siteId, assetId } = request;
    // Loose, like the database: it also stores ids without a UUID version.
    const site = isUUID(siteId, 'loose') ? await this.siteRepo.findById(tenantId, siteId) : null;
    if (!site) throw new EntityNotFoundError('Site', siteId);

    // The request class lets a null through, which also means that no asset is given.
    if (assetId === undefined || assetId === null) return { siteId: site.id };
    const asset = isUUID(assetId, 'loose') ? await this.assetRepo.findById(tenantId, assetId) : null;
    if (!asset) throw new EntityNotFoundError('Asset', assetId);
    return { siteId: site.id, assetId: asset.id };
  }

  private async findDuplicateOpenWorkOrder(tenantId: string, assetId: string): Promise<WorkOrder | undefined> {
    const openStatuses = new Set<WorkOrderStatus>([
      WorkOrderStatus.Created,
      WorkOrderStatus.Assigned,
      WorkOrderStatus.InProgress,
      WorkOrderStatus.Paused,
      WorkOrderStatus.Reopened,
    ]);
    const existing = await this.workOrderRepo.findByAsset(tenantId, assetId);
    return existing.find((wo) => openStatuses.has(wo.status));
  }

  async findAll(): Promise<WorkRequest[]> {
    return this.workRequestRepo.findByTenant(this.tenantId);
  }

  async findOne(id: string): Promise<WorkRequest> {
    const request = await this.workRequestRepo.findById(this.tenantId, id);
    if (!request) {
      throw new EntityNotFoundError('WorkRequest', id);
    }
    return request;
  }

  async updateStatus(id: string, dto: UpdateWorkRequestStatusRequest): Promise<WorkRequest> {
    const tenantId = this.tenantId;
    const request = await this.findOne(id);

    if (dto.status === WorkRequestStatus.Rejected && !dto.rejectedReason) {
      throw new ValidationError('Rejected reason is required when rejecting a work request');
    }

    const updated = await this.workRequestRepo.updateStatus(tenantId, id, dto.status, dto.respondedBy, dto.rejectedReason);

    await this.eventBus.publish({
      tenantId,
      eventType: 'WorkRequestStatusChanged',
      sourceSystem: 'mms-api',
      payload: { workRequestId: id, status: dto.status },
      correlationId: uuidv4(),
    });

    return updated;
  }

  async convertToWorkOrder(id: string, userId: string): Promise<WorkOrder> {
    const tenantId = this.tenantId;
    const request = await this.findOne(id);

    if (request.status === WorkRequestStatus.Converted) {
      throw new ValidationError('Work request has already been converted to a work order');
    }

    // Map priority
    const priorityMap: Record<string, WorkOrderPriority> = {
      low: WorkOrderPriority.Low,
      medium: WorkOrderPriority.Medium,
      high: WorkOrderPriority.High,
    };

    const workOrder: WorkOrder = {
      id: uuidv4(),
      tenantId,
      siteId: request.siteId,
      type: WorkOrderType.Breakdown, // Work requests usually result in breakdown WOs
      priority: priorityMap[request.priority] || WorkOrderPriority.Medium,
      status: WorkOrderStatus.Created,
      createdBy: userId,
      createdAt: new Date(),
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1,
    };

    const savedWo = await this.workOrderRepo.saveWorkOrder(workOrder);

    // Link asset if present
    if (request.assetId) {
      await this.workOrderRepo.saveWorkOrderAsset({
        id: uuidv4(),
        tenantId,
        workOrderId: savedWo.id,
        assetId: request.assetId,
      });
    }

    // Update work request status
    await this.workRequestRepo.updateStatus(tenantId, id, WorkRequestStatus.Converted, userId);
    await this.workRequestRepo.setConvertedWorkOrder(tenantId, id, savedWo.id);

    await this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.WorkOrderCreated,
      sourceSystem: 'mms-api',
      payload: { workOrderId: savedWo.id, sourceWorkRequestId: id },
      correlationId: uuidv4(),
    });

    return savedWo;
  }

  async createPublic(dto: CreateWorkRequestRequest, token: string): Promise<WorkRequest> {
    // Find tenant by public access token
    const configs = await this.tenantConfigRepo.findAll();
    const tenantConfig = configs.find((c) => c.publicAccessToken === token);

    if (!tenantConfig) {
      throw new ValidationError('Invalid or expired public access token');
    }
    await this.requireSiteAndAsset(tenantConfig.tenantId, dto);

    const workRequest: WorkRequest = {
      id: uuidv4(),
      tenantId: tenantConfig.tenantId,
      title: dto.title,
      description: dto.description,
      requestedBy: dto.requestedBy || 'Public User',
      requestedAt: new Date(),
      priority: dto.priority,
      status: WorkRequestStatus.Submitted,
      assetId: dto.assetId,
      siteId: dto.siteId,
      photoUrls: dto.photoUrls || [],
      category: dto.category,
    };

    const created = await this.workRequestRepo.create(workRequest);

    // Send email notification to configured contact
    if (tenantConfig.contactEmail) {
      await this.emailTransport.sendEmail(
        tenantConfig.contactEmail,
        `New Work Request Submitted: ${workRequest.title}`,
        `A new work request has been submitted by ${workRequest.requestedBy}.\nPriority: ${workRequest.priority}\nDescription: ${workRequest.description}`,
      );
    }

    // Publish event
    await this.eventBus.publish({
      tenantId: tenantConfig.tenantId,
      eventType: 'RequestSubmitted',
      sourceSystem: 'mms-api-public',
      payload: { workRequestId: created.id },
      correlationId: uuidv4(),
    });

    return created;
  }
}
