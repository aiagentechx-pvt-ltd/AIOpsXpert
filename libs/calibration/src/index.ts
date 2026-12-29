import { CalibrationSchedule, CalibrationRecord, CalibrationIntervalType, CalibrationResult, TenantConfig } from '@aiopsxpert/domain';

export interface CalibrationCheckResult {
  isOverdue: boolean;
  isDue: boolean;
  daysUntilDue: number;
  daysOverdue: number;
}

export class CalibrationToleranceExceededError extends Error {
  constructor(message: string = 'Calibration tolerance exceeded') {
    super(message);
    this.name = 'CalibrationToleranceExceededError';
  }
}

export class CalibrationMissingFieldError extends Error {
  constructor(field: string) {
    super(`Missing required calibration field: ${field}`);
    this.name = 'CalibrationMissingFieldError';
  }
}

export class CalibrationNotEnabledError extends Error {
  constructor() {
    super('Calibration management is not enabled for this tenant');
    this.name = 'CalibrationNotEnabledError';
  }
}

export function checkCalibrationStatus(
  schedule: CalibrationSchedule,
  now: Date
): CalibrationCheckResult {
  const nextDueDate = new Date(schedule.nextDueDate);
  const diffTime = nextDueDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    isOverdue: diffTime < 0,
    isDue: diffDays <= 7 && diffTime >= 0, // Due if within 7 days
    daysUntilDue: Math.max(0, diffDays),
    daysOverdue: Math.max(0, -diffDays)
  };
}

export function calculateNextDueDate(
  schedule: CalibrationSchedule,
  completedAt: Date
): Date {
  const nextDueDate = new Date(completedAt);
  
  if (schedule.intervalType === CalibrationIntervalType.Days) {
    nextDueDate.setDate(nextDueDate.getDate() + schedule.intervalValue);
  }
  // Other interval types (usage hours, cycles) would require historical usage data 
  // which is typically handled at the service layer by querying usage logs.
  
  return nextDueDate;
}

export function validateCalibrationRecord(
  record: CalibrationRecord,
  schedule: CalibrationSchedule
): void {
  if (record.result === CalibrationResult.Pass || record.result === CalibrationResult.Adjusted) {
    if (record.measuredValue !== undefined && record.expectedValue !== undefined && record.tolerance !== undefined) {
      const deviation = Math.abs(record.measuredValue - record.expectedValue);
      if (deviation > record.tolerance) {
        throw new CalibrationToleranceExceededError(
          `Measured value ${record.measuredValue} deviates from expected ${record.expectedValue} by ${deviation}, which exceeds tolerance ${record.tolerance}`
        );
      }
    }
  }

  if (!record.calibratedBy) throw new CalibrationMissingFieldError('calibratedBy');
  if (!record.calibratedAt) throw new CalibrationMissingFieldError('calibratedAt');
  if (!record.referenceStandard) throw new CalibrationMissingFieldError('referenceStandard');
}

export function shouldAutoCreateWorkOrder(
  schedule: CalibrationSchedule,
  tenantConfig: TenantConfig
): boolean {
  return tenantConfig.enableCalibration && schedule.autoCreateWorkOrder && schedule.isActive;
}

/** True when this due date already has its work order. A schedule without a stored date never had one. */
export function hasWorkOrderForDueDate({ lastWorkOrderDueDate, nextDueDate }: CalibrationSchedule): boolean {
  return lastWorkOrderDueDate?.getTime() === nextDueDate.getTime();
}

export * from './tolerance';
export * from './certificate-pdf';
