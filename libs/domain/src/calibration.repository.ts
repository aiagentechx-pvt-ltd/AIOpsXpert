import { CalibrationSchedule, CalibrationRecord, CalibrationCertificate } from './calibration.interfaces';

export interface CalibrationScheduleRepository {
  findById(tenantId: string, id: string): Promise<CalibrationSchedule | null>;
  findByAssetId(tenantId: string, assetId: string): Promise<CalibrationSchedule[]>;
  findAllActive(tenantId: string): Promise<CalibrationSchedule[]>;
  findDue(tenantId: string, now: Date): Promise<CalibrationSchedule[]>;
  findOverdue(tenantId: string, now: Date): Promise<CalibrationSchedule[]>;
  /** Leaves `lastWorkOrderDueDate` as it is stored, and out of the answer: only `markWorkOrderCreated` writes it. */
  save(schedule: CalibrationSchedule): Promise<CalibrationSchedule>;
  /** Stores that the schedule has a work order for this due date, and changes nothing else of it. */
  markWorkOrderCreated(tenantId: string, id: string, dueDate: Date): Promise<void>;
  delete(tenantId: string, id: string): Promise<void>;
}

export interface CalibrationRecordRepository {
  findById(tenantId: string, id: string): Promise<CalibrationRecord | null>;
  findByAssetId(tenantId: string, assetId: string): Promise<CalibrationRecord[]>;
  findByScheduleId(tenantId: string, scheduleId: string): Promise<CalibrationRecord[]>;
  save(record: CalibrationRecord): Promise<CalibrationRecord>;
}

export interface CalibrationCertificateRepository {
  findById(tenantId: string, id: string): Promise<CalibrationCertificate | null>;
  findByRecordId(tenantId: string, recordId: string): Promise<CalibrationCertificate | null>;
  findByAssetId(tenantId: string, assetId: string): Promise<CalibrationCertificate[]>;
  save(certificate: CalibrationCertificate): Promise<CalibrationCertificate>;
  generateNextCertificateNumber(tenantId: string): Promise<string>;
}
