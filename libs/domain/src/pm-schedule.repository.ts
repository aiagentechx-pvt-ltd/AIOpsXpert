import { MaintenanceSchedule, PmExecutionLog, ShutdownWindow, IntervalType, PmScheduleStatus } from './interfaces';

export interface PmScheduleRepository {
  findById(tenantId: string, id: string): Promise<MaintenanceSchedule | null>;
  findByAssetId(tenantId: string, assetId: string): Promise<MaintenanceSchedule[]>;
  findAllActive(tenantId: string): Promise<MaintenanceSchedule[]>;
  save(schedule: MaintenanceSchedule): Promise<MaintenanceSchedule>;
  delete(tenantId: string, id: string): Promise<void>;
  findDueSchedules(tenantId: string, now: Date): Promise<MaintenanceSchedule[]>;
  findUpcoming(tenantId: string, threshold: Date): Promise<MaintenanceSchedule[]>;
  findMissed(tenantId: string, now: Date): Promise<MaintenanceSchedule[]>;
  // NEW
  findBySiteId(tenantId: string, siteId: string): Promise<MaintenanceSchedule[]>;
  findByStatus(tenantId: string, status: PmScheduleStatus): Promise<MaintenanceSchedule[]>;
  findDueByMeter(tenantId: string, assetId: string, currentValue: number, meterType: IntervalType): Promise<MaintenanceSchedule[]>;
  generateNextCode(tenantId: string, prefix: string): Promise<string>;
  bulkUpdateNextDueDate(updates: Array<{ id: string; nextDueDate: Date }>): Promise<void>;
}


export interface ShutdownWindowRepository {
  findActiveBySite(tenantId: string, siteId: string, date: Date): Promise<ShutdownWindow[]>;
  findAll(tenantId: string): Promise<ShutdownWindow[]>;
  save(window: ShutdownWindow): Promise<ShutdownWindow>;
  delete(tenantId: string, id: string): Promise<void>;
}
