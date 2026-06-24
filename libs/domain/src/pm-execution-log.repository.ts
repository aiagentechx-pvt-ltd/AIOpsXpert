import { PmExecutionLog } from './interfaces';

export interface PmExecutionLogRepository {
  save(log: PmExecutionLog): Promise<PmExecutionLog>;
  findByIdempotencyKey(tenantId: string, key: string): Promise<PmExecutionLog | null>;
  findByScheduleId(tenantId: string, scheduleId: string): Promise<PmExecutionLog[]>;
  findInDateRange(tenantId: string, from: Date, to: Date): Promise<PmExecutionLog[]>;
  findMissedExecutions(tenantId: string, since: Date): Promise<PmExecutionLog[]>;
}
