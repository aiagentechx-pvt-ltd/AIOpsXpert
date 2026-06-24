import { ReportDefinition, ScheduledReport } from './interfaces';

export interface ReportRepository {
  create(report: ReportDefinition): Promise<ReportDefinition>;
  findByTenant(tenantId: string): Promise<ReportDefinition[]>;
  findById(tenantId: string, id: string): Promise<ReportDefinition | null>;
  findShared(tenantId: string): Promise<ReportDefinition[]>;
  update(tenantId: string, id: string, updates: Partial<Omit<ReportDefinition, 'id' | 'tenantId'>>): Promise<ReportDefinition>;
  delete(tenantId: string, id: string): Promise<void>;

  // Scheduled reports
  createSchedule(schedule: ScheduledReport): Promise<ScheduledReport>;
  findSchedulesByReport(tenantId: string, reportDefinitionId: string): Promise<ScheduledReport[]>;
  findDueSchedules(): Promise<ScheduledReport[]>;
  updateScheduleLastSent(tenantId: string, id: string): Promise<void>;
}
