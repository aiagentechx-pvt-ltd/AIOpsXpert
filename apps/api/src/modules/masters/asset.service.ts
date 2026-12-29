import { Inject, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type {
  AssetRepository,
  AssetCategoryRepository,
  ExtensionProfileRepository,
  AssetTransferLogRepository,
  DowntimeRepository,
  SubscriptionRepository,
  PricingPlanRepository,
  AssetDecisionRepository,
  SiteRepository,
} from '@aiopsxpert/domain';
import {
  ASSET_REPOSITORY,
  ASSET_CATEGORY_REPOSITORY,
  PROFILE_REPOSITORY,
  TRANSFER_LOG_REPOSITORY,
  DOWNTIME_REPOSITORY,
  SUBSCRIPTION_REPOSITORY,
  PRICING_PLAN_REPOSITORY,
  ASSET_DECISION_REPOSITORY,
  SITE_REPOSITORY,
  AssetType,
  AssetStatus,
  AssetTransferStatus,
  AssetDecisionType,
  TenantContext,
  EntityNotFoundError,
  ValidationError,
  PlanLimitExceededError,
} from '@aiopsxpert/domain';
import { PlanEnforcementEngine } from '@aiopsxpert/domain';
import { AssetTransferEngine } from '@aiopsxpert/workflow';
import {
  CreateAssetCategoryRequest,
  AssetCategoryResponse,
  CreateAssetDto,
  AssetResponseDto,
  InitiateTransferDto,
  ReceiveTransferDto,
  AssetTransferResponseDto,
  ReportDowntimeDto,
  ResolveDowntimeDto,
  DowntimeResponseDto,
  AssetMetricsResponseDto,
  InitiateAssetDecisionDto,
  AssetDecisionResponseDto,
} from '@aiopsxpert/api-contracts';
import { WorkOrderPriority } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AssetService {
  constructor(
    @Inject(ASSET_CATEGORY_REPOSITORY)
    private readonly categoryRepository: AssetCategoryRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepository: AssetRepository,
    @Inject(PROFILE_REPOSITORY)
    private readonly profileRepository: ExtensionProfileRepository,
    @Inject(TRANSFER_LOG_REPOSITORY)
    private readonly transferLogRepository: AssetTransferLogRepository,
    @Inject(DOWNTIME_REPOSITORY)
    private readonly downtimeRepository: DowntimeRepository,
    @Inject(SUBSCRIPTION_REPOSITORY)
    private readonly subscriptionRepo: SubscriptionRepository,
    @Inject(PRICING_PLAN_REPOSITORY)
    private readonly planRepo: PricingPlanRepository,
    @Inject(ASSET_DECISION_REPOSITORY)
    private readonly assetDecisionRepo: AssetDecisionRepository,
    @Inject(SITE_REPOSITORY)
    private readonly siteRepo: SiteRepository,
    private readonly tenantContext: TenantContext,
    private readonly engine: PlanEnforcementEngine,
    private readonly transferEngine: AssetTransferEngine,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  // --- Asset Methods ---

  async createAsset(dto: CreateAssetDto): Promise<AssetResponseDto> {
    const tenantId = this.tenantId;

    // --- Subscription Enforcement ---
    const subscription = await this.subscriptionRepo.findByTenantId(tenantId);
    if (subscription) {
      const plan = await this.planRepo.findById(subscription.planId);
      if (plan) {
        const canAdd = this.engine.canAddAsset(plan, {
          tenantId,
          activeUsers: subscription.usage.usersCount,
          totalAssets: subscription.usage.assetsCount,
          totalSites: subscription.usage.sitesCount,
          monthlyWorkOrderCount: subscription.usage.monthlyWorkOrderCount,
          storageBytes: subscription.usage.storageBytes,
        });
        if (!canAdd) {
          throw new PlanLimitExceededError('Asset', plan.name);
        }
      }
    }
    // --------------------------------

    const siteId = await this.chooseSiteId(dto.siteId);

    // 1. Create Asset
    const assetId = uuidv4();
    const asset = await this.assetRepository.save({
      ...dto,
      id: assetId,
      tenantId,
      assetType: dto.vehicleProfile ? AssetType.Vehicle : dto.machineProfile ? AssetType.Machine : AssetType.Equipment,
      serialNumber: dto.name + '-' + Date.now(), // Placeholder for unique serial
      siteId,
      mobility: 'fixed',
      deployment: 'indoor',
      requiresCalibration: dto.requiresCalibration ?? false,
      calibrationStatus: 'ok',
      gpsEnabled: false,
      version: 1,
    } as any);

    // 2. Create Profile if applicable
    let vehicleProfile = undefined;
    let machineProfile = undefined;

    if (dto.vehicleProfile) {
      vehicleProfile = await this.profileRepository.saveVehicleProfile({
        ...dto.vehicleProfile,
        id: uuidv4(),
        tenantId,
        assetId,
        odometerUnit: dto.vehicleProfile.odometerUnit as any,
      } as any);
    } else if (dto.machineProfile) {
      machineProfile = await this.profileRepository.saveMachineProfile({
        ...dto.machineProfile,
        id: uuidv4(),
        tenantId,
        assetId,
        requiresLockoutTagout: dto.machineProfile.requiresLockoutTagout ?? false,
      } as any);
    }

    // --- Update Usage ---
    if (subscription) {
      await this.subscriptionRepo.updateUsage(tenantId, {
        assetsCount: (subscription.usage.assetsCount || 0) + 1,
      });
    }
    // --------------------

    return this.toAssetResponse(asset, vehicleProfile, machineProfile);
  }

  /**
   * The site of a new asset: the one that was asked for, or the only one of the tenant.
   * Returns the id as the database holds it: the asset stores it as text, so an id in capitals would not match its site.
   */
  private async chooseSiteId(requestedId?: string): Promise<string> {
    // The request class lets a null through, which also means that no site is given.
    if (requestedId === undefined || requestedId === null) {
      const [onlySite, ...otherSites] = await this.siteRepo.findAll(this.tenantId);
      if (!onlySite) throw new ValidationError('Create a site first: an asset must belong to a site');
      if (otherSites.length > 0) throw new ValidationError('Choose a site for the asset: the tenant has more than one');
      return onlySite.id;
    }

    // The HTTP route refuses an id that is not a uuid earlier, but for any other caller the database would fail on it.
    // Loose, like the database: it also stores ids without a UUID version.
    const site = isUUID(requestedId, 'loose') ? await this.siteRepo.findById(this.tenantId, requestedId) : null;
    if (!site) throw new EntityNotFoundError('Site', requestedId);
    return site.id;
  }

  async getAsset(id: string): Promise<AssetResponseDto> {
    const tenantId = this.tenantId;
    const asset = await this.assetRepository.findById(tenantId, id);
    if (!asset) {
      throw new EntityNotFoundError('Asset', id);
    }

    const vehicleProfile = await this.profileRepository.findVehicleProfileByAssetId(tenantId, id);
    const machineProfile = await this.profileRepository.findMachineProfileByAssetId(tenantId, id);

    return this.toAssetResponse(asset, vehicleProfile, machineProfile);
  }

  async getAssetByQr(qrCode: string): Promise<AssetResponseDto> {
    const tenantId = this.tenantId;
    let asset = await this.assetRepository.findBySerialNumber(tenantId, qrCode);
    if (!asset) asset = await this.assetRepository.findById(tenantId, qrCode);
    if (!asset) throw new EntityNotFoundError('Asset', qrCode);

    const vehicleProfile = await this.profileRepository.findVehicleProfileByAssetId(tenantId, asset.id);
    const machineProfile = await this.profileRepository.findMachineProfileByAssetId(tenantId, asset.id);

    return this.toAssetResponse(asset, vehicleProfile, machineProfile);
  }

  async listAssets(): Promise<AssetResponseDto[]> {
    const tenantId = this.tenantId;
    const [assets, vehicleProfiles, machineProfiles] = await Promise.all([
      this.assetRepository.listAllByTenant(tenantId),
      this.profileRepository.findVehicleProfilesByTenant(tenantId),
      this.profileRepository.findMachineProfilesByTenant(tenantId),
    ]);
    const vehicleProfileByAsset = new Map(vehicleProfiles.map((profile) => [profile.assetId, profile]));
    const machineProfileByAsset = new Map(machineProfiles.map((profile) => [profile.assetId, profile]));

    return assets.map((asset) =>
      this.toAssetResponse(asset, vehicleProfileByAsset.get(asset.id) ?? null, machineProfileByAsset.get(asset.id) ?? null),
    );
  }

  // --- Transfer Methods ---

  async initiateTransfer(assetId: string, dto: InitiateTransferDto): Promise<AssetTransferResponseDto> {
    const tenantId = this.tenantId;
    const asset = await this.assetRepository.findById(tenantId, assetId);
    if (!asset) throw new EntityNotFoundError('Asset', assetId);

    const active = await this.transferLogRepository.findActiveTransfer(tenantId, assetId);
    if (active) throw new ValidationError('Asset already has an active transfer in progress');

    if (!this.transferEngine.canInitiate()) {
      throw new ValidationError('Cannot initiate a transfer based on the current state');
    }

    const log = await this.transferLogRepository.save({
      id: uuidv4(),
      tenantId,
      assetId,
      fromSiteId: asset.siteId,
      toSiteId: dto.toSiteId,
      transferredBy: dto.transferredBy,
      transferredAt: new Date(),
      reason: dto.reason,
      status: AssetTransferStatus.Initiated,
      notes: dto.notes,
    } as any);

    return this.toTransferResponse(log);
  }

  async receiveTransfer(assetId: string, transferId: string, dto: ReceiveTransferDto): Promise<AssetTransferResponseDto> {
    const tenantId = this.tenantId;
    const log = await this.transferLogRepository.findById(tenantId, transferId);
    if (!log || log.assetId !== assetId) throw new EntityNotFoundError('TransferLog', transferId);

    // We expect the transfer to be in transit or initiated
    const updatedLog = this.transferEngine.receive(log, dto.receivedBy, dto.notes);

    const savedLog = await this.transferLogRepository.save(updatedLog);

    // 2. Update Asset site
    const asset = await this.assetRepository.findById(tenantId, assetId);
    if (asset) {
      asset.siteId = log.toSiteId;
      await this.assetRepository.save(asset);
    }

    return this.toTransferResponse(savedLog);
  }

  async getTransferHistory(assetId: string): Promise<AssetTransferResponseDto[]> {
    const tenantId = this.tenantId;
    const logs = await this.transferLogRepository.findByAssetId(tenantId, assetId);
    return logs.map((l) => this.toTransferResponse(l));
  }

  async listPendingTransfers(): Promise<AssetTransferResponseDto[]> {
    const logs = await this.transferLogRepository.findPendingByTenant(this.tenantId);
    return logs.map((l) => this.toTransferResponse(l));
  }

  // --- Downtime Methods ---

  async reportDowntime(assetId: string, dto: ReportDowntimeDto): Promise<DowntimeResponseDto> {
    const tenantId = this.tenantId;
    const active = await this.downtimeRepository.findActiveByAssetId(tenantId, assetId);
    if (active) throw new ValidationError('Asset is already reported as down');

    const record = await this.downtimeRepository.save({
      id: uuidv4(),
      tenantId,
      assetId,
      workOrderId: dto.workOrderId,
      startedAt: new Date(),
      causeCategory: dto.causeCategory,
      reportedBy: dto.reportedBy,
      reportedAt: new Date(),
      impactDescription: dto.impactDescription,
      isPlanned: dto.isPlanned ?? false,
    } as any);

    return this.toDowntimeResponse(record);
  }

  async resolveDowntime(assetId: string, downtimeId: string, dto: ResolveDowntimeDto): Promise<DowntimeResponseDto> {
    const tenantId = this.tenantId;
    const record = await this.downtimeRepository.findById(tenantId, downtimeId);
    if (!record || record.assetId !== assetId) throw new EntityNotFoundError('DowntimeRecord', downtimeId);
    if (record.endedAt) throw new ValidationError('Downtime is already resolved');

    record.endedAt = new Date();
    record.durationMinutes = Math.round((record.endedAt.getTime() - record.startedAt.getTime()) / (1000 * 60));
    record.impactDescription = dto.notes
      ? record.impactDescription
        ? record.impactDescription + ' | ' + dto.notes
        : dto.notes
      : record.impactDescription;

    const saved = await this.downtimeRepository.save(record);
    return this.toDowntimeResponse(saved);
  }

  // --- Asset Decision / Postmortem Methods ---

  async initiateDecision(assetId: string, dto: InitiateAssetDecisionDto): Promise<AssetDecisionResponseDto> {
    const tenantId = this.tenantId;
    const asset = await this.assetRepository.findById(tenantId, assetId);
    if (!asset) throw new EntityNotFoundError('Asset', assetId);

    const decision = await this.assetDecisionRepo.save({
      id: require('crypto').randomUUID(),
      tenantId,
      assetId,
      decisionType: dto.decisionType as AssetDecisionType,
      rootCauseAnalysis: dto.rootCauseAnalysis,
      failureMode: dto.failureMode,
      recommendations: dto.recommendations,
      salvageValue: dto.salvageValue,
      disposalCost: dto.disposalCost,
      replacementAssetId: dto.replacementAssetId,
      workOrderId: dto.workOrderId,
      createdBy: dto.createdBy,
      createdAt: new Date(),
    });

    if (dto.decommission) {
      asset.status = AssetStatus.Decommissioned;
      await this.assetRepository.save(asset);
    }

    return this.toDecisionResponse(decision);
  }

  async getAssetDecisions(assetId: string): Promise<AssetDecisionResponseDto[]> {
    const records = await this.assetDecisionRepo.findByAssetId(this.tenantId, assetId);
    return records.map((r) => this.toDecisionResponse(r));
  }

  async getAssetMetrics(assetId: string, days: number = 30): Promise<AssetMetricsResponseDto> {
    const tenantId = this.tenantId;
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - days);

    return await this.downtimeRepository.getMetrics(tenantId, assetId, fromDate);
  }

  // --- Mappers ---

  private toCategoryResponse(entity: any): AssetCategoryResponse {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      industryType: entity.industryType,
      criticalityDefault: entity.criticalityDefault,
    };
  }

  private toAssetResponse(asset: any, vehicle?: any, machine?: any): AssetResponseDto {
    return {
      id: asset.id,
      name: asset.name,
      serialNumber: asset.serialNumber,
      description: asset.description,
      categoryId: asset.categoryId,
      status: asset.status,
      ownership: asset.ownership,
      ownershipContractRef: asset.ownershipContractRef,
      requiresCalibration: asset.requiresCalibration,
      currencyCode: asset.currencyCode,
      vehicleProfile: vehicle,
      machineProfile: machine,
      version: asset.version,
      createdAt: asset.createdAt.toISOString(),
      updatedAt: asset.updatedAt.toISOString(),
    };
  }

  private toTransferResponse(log: any): AssetTransferResponseDto {
    return {
      id: log.id,
      assetId: log.assetId,
      fromSiteId: log.fromSiteId,
      toSiteId: log.toSiteId,
      transferredBy: log.transferredBy,
      transferredAt: log.transferredAt.toISOString(),
      reason: log.reason,
      status: log.status,
      receivedBy: log.receivedBy,
      receivedAt: log.receivedAt?.toISOString(),
      notes: log.notes,
    };
  }

  private toDowntimeResponse(record: any): DowntimeResponseDto {
    return {
      id: record.id,
      assetId: record.assetId,
      startedAt: record.startedAt.toISOString(),
      endedAt: record.endedAt?.toISOString(),
      durationMinutes: record.durationMinutes,
      causeCategory: record.causeCategory,
      reportedBy: record.reportedBy,
      isPlanned: record.isPlanned,
    };
  }

  private toDecisionResponse(d: any): AssetDecisionResponseDto {
    return {
      id: d.id,
      assetId: d.assetId,
      decisionType: d.decisionType,
      rootCauseAnalysis: d.rootCauseAnalysis,
      failureMode: d.failureMode,
      recommendations: d.recommendations,
      salvageValue: d.salvageValue,
      disposalCost: d.disposalCost,
      replacementAssetId: d.replacementAssetId,
      workOrderId: d.workOrderId,
      approvedBy: d.approvedBy,
      approvedAt: d.approvedAt?.toISOString(),
      createdBy: d.createdBy,
      createdAt: d.createdAt.toISOString(),
    };
  }
}
