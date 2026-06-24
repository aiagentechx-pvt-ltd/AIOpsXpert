import { TenantScoped } from './interfaces';

export enum SensorDeviceStatus {
  Active = 'active',
  Inactive = 'inactive',
  Offline = 'offline',
  Maintenance = 'maintenance'
}

export enum ConditionOperator {
  GreaterThan = 'gt',
  LessThan = 'lt',
  Equal = 'eq',
  GreaterThanOrEqual = 'gte',
  LessThanOrEqual = 'lte'
}

export enum AlertSeverity {
  Info = 'info',
  Warning = 'warning',
  Critical = 'critical'
}

export enum AlertAction {
  Notify = 'notify',
  CreateWorkOrder = 'create_wo',
  Escalate = 'escalate'
}

export interface SensorDevice extends TenantScoped {
  id: string;
  assetId: string;
  siteId: string;
  deviceType: string;
  protocol: string;
  status: SensorDeviceStatus;
  credentials?: string;
  lastHeartbeat?: Date;
}

export interface SensorReading extends TenantScoped {
  id: string;
  deviceId: string;
  assetId: string;
  readingType: string;
  value: number;
  unit: string;
  timestamp: Date;
  quality: string;
  idempotencyKey?: string;
  eventVersion?: string;
}


export interface ConditionThreshold extends TenantScoped {
  id: string;
  assetId: string;
  readingType: string;
  warningValue: number;
  criticalValue: number;
  operator: ConditionOperator;
  sustainedDurationMinutes: number;
  action: AlertAction;
}

export interface SensorAlert extends TenantScoped {
  id: string;
  deviceId: string;
  assetId: string;
  alertType: string;
  severity: AlertSeverity;
  reading: number;
  threshold: number;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
}

export interface DeviceCertificate extends TenantScoped {
  id: string;
  deviceId: string;
  certificateFingerprint: string;
  issuedAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
}

export interface DeviceProvisioningToken extends TenantScoped {
  token: string;
  expiresAt: Date;
  maxUses: number;
  usedCount: number;
}

