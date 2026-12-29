import { TenantScoped } from './interfaces';

export enum CalibrationResult {
  Pass = 'pass',
  Fail = 'fail',
  Adjusted = 'adjusted',
}

export enum CalibrationIntervalType {
  Days = 'days',
  UsageHours = 'usage_hours',
  CycleCount = 'cycle_count',
}

export enum CalibrationStatus {
  NotApplicable = 'not_applicable',
  Due = 'due',
  Overdue = 'overdue',
  Calibrated = 'calibrated',
}

export interface CalibrationSchedule extends TenantScoped {
  id: string;
  assetId: string;
  componentId?: string;
  intervalType: CalibrationIntervalType;
  intervalValue: number;
  lastCalibrationDate?: Date;
  nextDueDate: Date;
  /** The due date that last got a work order. A schedule needs a new one when `nextDueDate` differs from it. */
  lastWorkOrderDueDate?: Date;
  standardReference: string;
  autoCreateWorkOrder: boolean;
  responsibleRole: string;
  tolerance?: string;
  isActive: boolean;
  version: number;
}

export interface CalibrationRecord extends TenantScoped {
  id: string;
  assetId: string;
  scheduleId?: string;
  workOrderId?: string;
  calibratedBy: string; // user_id
  calibratedAt: Date;
  result: CalibrationResult;
  referenceStandard: string;
  measuredValue?: number;
  expectedValue?: number;
  tolerance?: number;
  uncertainty?: number;
  environmentalConditions?: {
    temperature?: number;
    humidity?: number;
    pressure?: number;
  };
  notes?: string;
  certificateId?: string;
}

export interface CalibrationCertificate extends TenantScoped {
  id: string;
  calibrationRecordId: string;
  certificateNumber: string;
  issuedBy: string;
  issuedAt: Date;
  validUntil: Date;
  documentUrl?: string;
}

export interface CalibrationDashboard {
  dueCount: number;
  overdueCount: number;
  compliantCount: number;
  compliancePercentage: number;
}
