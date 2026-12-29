import { SensorDevice, SensorReading, ConditionThreshold, SensorAlert } from './iot.interfaces';
import { AssetHealthScore } from './asset-health';
import { AssetRiskScore } from './interfaces';

export interface SensorDeviceRepository {
  register(device: SensorDevice): Promise<SensorDevice>;
  findByAsset(tenantId: string, assetId: string): Promise<SensorDevice[]>;
  findByTenant(tenantId: string): Promise<SensorDevice[]>;
  updateHeartbeat(tenantId: string, deviceId: string, heartbeat: Date): Promise<void>;
  deactivate(tenantId: string, deviceId: string): Promise<void>;
}

export interface SensorReadingRepository {
  bulkInsert(readings: SensorReading[]): Promise<void>;
  findByAsset(tenantId: string, assetId: string, from: Date, to: Date): Promise<SensorReading[]>;
  findLatest(tenantId: string, deviceId: string): Promise<SensorReading | null>;
  getAggregates(tenantId: string, assetId: string, readingType: string, from: Date, to: Date, interval: string): Promise<any[]>;
}

export interface ConditionThresholdRepository {
  save(threshold: ConditionThreshold): Promise<ConditionThreshold>;
  findByAsset(tenantId: string, assetId: string): Promise<ConditionThreshold[]>;
  findByReadingType(tenantId: string, readingType: string): Promise<ConditionThreshold[]>;
  delete(tenantId: string, id: string): Promise<void>;
}

export interface AssetRiskRepository {
  upsert(risk: AssetRiskScore): Promise<AssetRiskScore>;
  findByAsset(tenantId: string, assetId: string): Promise<AssetRiskScore | null>;
  /** With asset ids, only the scores of those assets; none for an empty list. */
  countHighRisk(tenantId: string, assetIds?: string[]): Promise<number>;
}

export interface SensorAlertRepository {
  save(alert: SensorAlert): Promise<SensorAlert>;
  findActive(tenantId: string, assetId?: string): Promise<SensorAlert[]>;
  acknowledge(tenantId: string, alertId: string, acknowledgedAt: Date): Promise<void>;
  resolve(tenantId: string, alertId: string, resolvedAt: Date): Promise<void>;
}
