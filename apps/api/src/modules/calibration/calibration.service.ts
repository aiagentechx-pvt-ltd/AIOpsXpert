import { Injectable, Inject } from '@nestjs/common';
import {
  CalibrationScheduleRepository,
  CalibrationRecordRepository,
  CalibrationCertificateRepository,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CALIBRATION_RECORD_REPOSITORY,
  CALIBRATION_CERTIFICATE_REPOSITORY,
  CalibrationSchedule,
  CalibrationRecord,
  CalibrationCertificate,
  CalibrationDashboard,
  ASSET_REPOSITORY,
  AssetRepository,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  CalibrationIntervalType,
  CalibrationStatus,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import {
  CreateCalibrationScheduleDto,
  UpdateCalibrationScheduleDto,
  RecordCalibrationDto,
  IssueCertificateDto,
} from '@aiopsxpert/api-contracts';
import {
  calculateNextDueDate,
  validateCalibrationRecord,
  checkCalibrationStatus,
  renderCertificatePdf,
  CertificateContext,
} from '@aiopsxpert/calibration';
import { v4 as uuid } from 'uuid';
import type { Writable } from 'stream';

@Injectable()
export class CalibrationService {
  constructor(
    @Inject(CALIBRATION_SCHEDULE_REPOSITORY)
    private readonly scheduleRepo: CalibrationScheduleRepository,
    @Inject(CALIBRATION_RECORD_REPOSITORY)
    private readonly recordRepo: CalibrationRecordRepository,
    @Inject(CALIBRATION_CERTIFICATE_REPOSITORY)
    private readonly certificateRepo: CalibrationCertificateRepository,
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
  ) {}

  // --- Schedules ---

  async listSchedules(tenantId: string, assetId?: string): Promise<CalibrationSchedule[]> {
    if (assetId) {
      return this.scheduleRepo.findByAssetId(tenantId, assetId);
    }
    return this.scheduleRepo.findAllActive(tenantId);
  }

  async getSchedule(tenantId: string, id: string): Promise<CalibrationSchedule> {
    const schedule = await this.scheduleRepo.findById(tenantId, id);
    if (!schedule) throw new EntityNotFoundError('CalibrationSchedule', id);
    return schedule;
  }

  async createSchedule(tenantId: string, dto: CreateCalibrationScheduleDto): Promise<CalibrationSchedule> {
    const schedule: CalibrationSchedule = {
      id: uuid(),
      tenantId,
      assetId: dto.assetId,
      componentId: dto.componentId,
      intervalType: dto.intervalType,
      intervalValue: dto.intervalValue,
      nextDueDate: calculateNextDueDate({ ...dto, id: '' } as any, new Date()), // Initial due date
      standardReference: dto.standardReference,
      autoCreateWorkOrder: dto.autoCreateWorkOrder ?? true,
      responsibleRole: dto.responsibleRole,
      tolerance: dto.tolerance,
      isActive: true,
      version: 1,
    };
    return this.scheduleRepo.save(schedule);
  }

  async updateSchedule(tenantId: string, id: string, dto: UpdateCalibrationScheduleDto): Promise<CalibrationSchedule> {
    const schedule = await this.getSchedule(tenantId, id);
    const { intervalType: previousType, intervalValue: previousValue } = schedule;

    if (dto.intervalType !== undefined) schedule.intervalType = dto.intervalType;
    if (dto.intervalValue !== undefined) schedule.intervalValue = dto.intervalValue;
    if (dto.standardReference !== undefined) schedule.standardReference = dto.standardReference;
    if (dto.autoCreateWorkOrder !== undefined) schedule.autoCreateWorkOrder = dto.autoCreateWorkOrder;
    if (dto.responsibleRole !== undefined) schedule.responsibleRole = dto.responsibleRole;
    if (dto.tolerance !== undefined) schedule.tolerance = dto.tolerance;
    if (dto.isActive !== undefined) schedule.isActive = dto.isActive;

    const intervalChanged = schedule.intervalType !== previousType || schedule.intervalValue !== previousValue;
    // calculateNextDueDate has no rule for usage hours and cycles: it returns the start date, which makes
    // the asset due at once. So the date stays as it is.
    if (intervalChanged && schedule.intervalType === CalibrationIntervalType.Days) {
      schedule.nextDueDate = calculateNextDueDate(schedule, schedule.lastCalibrationDate ?? new Date());
    }

    return this.scheduleRepo.save(schedule);
  }

  async deleteSchedule(tenantId: string, id: string): Promise<void> {
    await this.scheduleRepo.delete(tenantId, id);
  }

  // --- Records ---

  async listRecords(tenantId: string, assetId?: string, scheduleId?: string): Promise<CalibrationRecord[]> {
    if (scheduleId) return this.recordRepo.findByScheduleId(tenantId, scheduleId);
    if (assetId) return this.recordRepo.findByAssetId(tenantId, assetId);
    return []; // No global list for records yet
  }

  async recordCalibration(tenantId: string, dto: RecordCalibrationDto): Promise<CalibrationRecord> {
    const schedule = dto.scheduleId ? await this.getSchedule(tenantId, dto.scheduleId) : null;

    const record: CalibrationRecord = {
      id: uuid(),
      tenantId,
      assetId: dto.assetId,
      scheduleId: dto.scheduleId,
      workOrderId: dto.workOrderId,
      calibratedBy: dto.calibratedBy,
      calibratedAt: new Date(dto.calibratedAt),
      result: dto.result,
      referenceStandard: dto.referenceStandard,
      measuredValue: dto.measuredValue,
      expectedValue: dto.expectedValue,
      tolerance: dto.tolerance,
      uncertainty: dto.uncertainty,
      environmentalConditions: dto.environmentalConditions,
      notes: dto.notes,
    };

    if (schedule) {
      validateCalibrationRecord(record, schedule);

      // Update schedule's next due date
      schedule.lastCalibrationDate = record.calibratedAt;
      schedule.nextDueDate = calculateNextDueDate(schedule, record.calibratedAt);
      await this.scheduleRepo.save(schedule);

      // Update asset status
      const asset = await this.assetRepo.findById(tenantId, dto.assetId);
      if (asset) {
        asset.calibrationStatus = CalibrationStatus.Calibrated;
        asset.nextCalibrationDate = schedule.nextDueDate;
        await this.assetRepo.save(asset);
      }
    }

    return this.recordRepo.save(record);
  }

  // --- Certificates ---

  async listCertificates(tenantId: string, assetId?: string): Promise<CalibrationCertificate[]> {
    if (assetId) return this.certificateRepo.findByAssetId(tenantId, assetId);
    return [];
  }

  async issueCertificate(tenantId: string, dto: IssueCertificateDto): Promise<CalibrationCertificate> {
    const certNumber = await this.certificateRepo.generateNextCertificateNumber(tenantId);
    const validUntil = dto.validUntil ? new Date(dto.validUntil) : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    const certificate: CalibrationCertificate = {
      id: uuid(),
      tenantId,
      calibrationRecordId: dto.calibrationRecordId,
      certificateNumber: certNumber,
      issuedBy: dto.issuedBy,
      issuedAt: new Date(),
      validUntil,
      documentUrl: dto.documentUrl,
    };

    const saved = await this.certificateRepo.save(certificate);

    // Link certificate to record
    const record = await this.recordRepo.findById(tenantId, dto.calibrationRecordId);
    if (record) {
      record.certificateId = saved.id;
      await this.recordRepo.save(record);
    }

    return saved;
  }

  async getCertificate(tenantId: string, id: string): Promise<CalibrationCertificate> {
    const cert = await this.certificateRepo.findById(tenantId, id);
    if (!cert) throw new EntityNotFoundError('CalibrationCertificate', id);
    return cert;
  }

  /**
   * Streams a rendered ISO 17025 PDF certificate to the provided writable (typically
   * an Express response). Returns `false` when the certificate or its backing record
   * cannot be found; the controller maps that to a 404.
   */
  async streamCertificatePdf(
    tenantId: string,
    id: string,
    sink: Writable & { setHeader?: (k: string, v: string) => void },
  ): Promise<boolean> {
    const cert = await this.certificateRepo.findById(tenantId, id);
    if (!cert) return false;

    const record = await this.recordRepo.findById(tenantId, cert.calibrationRecordId);
    if (!record) return false;

    const asset = await this.assetRepo.findById(tenantId, record.assetId);
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);

    const ctx: CertificateContext = {
      certificate: cert,
      record,
      asset: {
        id: asset?.id ?? record.assetId,
        name: asset?.name ?? 'Unknown asset',
        serialNumber: (asset as any)?.serialNumber,
        manufacturer: (asset as any)?.manufacturer,
        model: (asset as any)?.model,
      },
      laboratory: {
        name: (tenantConfig as any)?.calibrationLab?.name ?? (tenantConfig as any)?.businessName ?? 'AIAgentechX Calibration Lab',
        address: (tenantConfig as any)?.calibrationLab?.address,
        accreditationNumber: (tenantConfig as any)?.calibrationLab?.accreditationNumber,
      },
      customer: { tenantId, name: (tenantConfig as any)?.displayName },
      uncertaintyComponents: record.uncertainty !== undefined ? [record.uncertainty] : [],
      signedBy: { name: cert.issuedBy },
    };

    if (sink.setHeader) {
      sink.setHeader('Content-Type', 'application/pdf');
      sink.setHeader('Content-Disposition', `inline; filename="cert-${cert.certificateNumber}.pdf"`);
    }
    await renderCertificatePdf(ctx, sink);
    return true;
  }

  // --- Dashboard ---

  async getDashboard(tenantId: string): Promise<CalibrationDashboard> {
    const schedules = await this.scheduleRepo.findAllActive(tenantId);
    const now = new Date();

    let dueCount = 0;
    let overdueCount = 0;

    for (const schedule of schedules) {
      const status = checkCalibrationStatus(schedule, now);
      if (status.isOverdue) overdueCount++;
      else if (status.isDue) dueCount++;
    }

    const compliantCount = schedules.length - overdueCount;
    const compliancePercentage = schedules.length > 0 ? (compliantCount / schedules.length) * 100 : 100;

    return {
      dueCount,
      overdueCount,
      compliantCount,
      compliancePercentage,
    };
  }
}
