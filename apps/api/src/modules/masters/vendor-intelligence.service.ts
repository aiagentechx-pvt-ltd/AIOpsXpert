import { Injectable, Inject } from '@nestjs/common';
import {
  PROCUREMENT_REPOSITORY,
  ProcurementRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrder,
  WorkOrderStatus,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CalibrationScheduleRepository,
  CalibrationSchedule,
  CALIBRATION_RECORD_REPOSITORY,
  CalibrationRecordRepository,
  CalibrationRecord,
  TenantContext,
  EntityNotFoundError,
  computeVendorIntelligence,
  VendorIntelligenceReport,
} from '@aiopsxpert/domain';

@Injectable()
export class VendorIntelligenceService {
  constructor(
    @Inject(PROCUREMENT_REPOSITORY)
    private readonly procurementRepo: ProcurementRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly workOrderRepo: WorkOrderRepository,
    @Inject(CALIBRATION_SCHEDULE_REPOSITORY)
    private readonly calScheduleRepo: CalibrationScheduleRepository,
    @Inject(CALIBRATION_RECORD_REPOSITORY)
    private readonly calRecordRepo: CalibrationRecordRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async computeScorecard(vendorId: string): Promise<VendorIntelligenceReport> {
    const tenantId = this.tenantId;

    const vendor = await this.procurementRepo.findVendorById(tenantId, vendorId);
    if (!vendor) {
      throw new EntityNotFoundError('Vendor', vendorId);
    }

    const contracts = await this.procurementRepo.findContractsByVendor(tenantId, vendorId);
    const coveredAssetIds = [
      ...new Set(contracts.map((c) => c.assetId).filter((id): id is string => Boolean(id))),
    ];

    const [closedWorkOrdersByAsset, calibrationSchedulesByAsset, calibrationRecordsByAsset] =
      await Promise.all([
        this.loadClosedWorkOrdersByAsset(tenantId, coveredAssetIds),
        this.loadCalibrationSchedulesByAsset(tenantId, coveredAssetIds),
        this.loadCalibrationRecordsByAsset(tenantId, coveredAssetIds),
      ]);

    return computeVendorIntelligence({
      contracts,
      closedWorkOrdersByAsset,
      calibrationSchedulesByAsset,
      calibrationRecordsByAsset,
    });
  }

  private async loadClosedWorkOrdersByAsset(
    tenantId: string,
    assetIds: string[],
  ): Promise<Record<string, WorkOrder[]>> {
    const result: Record<string, WorkOrder[]> = {};
    await Promise.all(
      assetIds.map(async (assetId) => {
        const wos = await this.workOrderRepo.findByAsset(tenantId, assetId);
        const closed = wos.filter((w) => w.status === WorkOrderStatus.Completed && w.completedAt);
        if (closed.length > 0) result[assetId] = closed;
      }),
    );
    return result;
  }

  private async loadCalibrationSchedulesByAsset(
    tenantId: string,
    assetIds: string[],
  ): Promise<Record<string, CalibrationSchedule[]>> {
    const result: Record<string, CalibrationSchedule[]> = {};
    await Promise.all(
      assetIds.map(async (assetId) => {
        const schedules = await this.calScheduleRepo.findByAssetId(tenantId, assetId);
        if (schedules.length > 0) result[assetId] = schedules;
      }),
    );
    return result;
  }

  private async loadCalibrationRecordsByAsset(
    tenantId: string,
    assetIds: string[],
  ): Promise<Record<string, CalibrationRecord[]>> {
    const result: Record<string, CalibrationRecord[]> = {};
    await Promise.all(
      assetIds.map(async (assetId) => {
        const records = await this.calRecordRepo.findByAssetId(tenantId, assetId);
        if (records.length > 0) result[assetId] = records;
      }),
    );
    return result;
  }
}
