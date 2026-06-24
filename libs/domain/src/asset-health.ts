import type { TenantScoped } from './interfaces';

export type HealthRiskBand = 'green' | 'yellow' | 'amber' | 'red';

export type HealthComponentName =
  | 'pm_compliance'
  | 'downtime_frequency'
  | 'failure_recurrence'
  | 'calibration_drift'
  | 'spare_usage'
  | 'sensor_anomaly'
  | 'technician_concern'
  | 'energy_inefficiency';

export interface AssetHealthComponent {
  name: HealthComponentName;
  weight: number;
  normalizedValue: number;
  rawValue: number;
  explanation: string;
}

export interface AssetHealthScore extends TenantScoped {
  id: string;
  assetId: string;
  score: number;
  riskBand: HealthRiskBand;
  components: AssetHealthComponent[];
  computedAt: Date;
  validUntil: Date;
  modelVersion: string;
}

export interface HealthScoreWeights extends TenantScoped {
  id: string;
  weights: Partial<Record<HealthComponentName, number>>;
}

export const DEFAULT_HEALTH_WEIGHTS: Record<HealthComponentName, number> = {
  pm_compliance:       0.25,
  downtime_frequency:  0.25,
  failure_recurrence:  0.20,
  calibration_drift:   0.15,
  spare_usage:         0.10,
  sensor_anomaly:      0.05,
  technician_concern:  0.00, // Phase 8 — activates when AssetNote data is available
  energy_inefficiency: 0.00, // IoT — activates when energy readings feed in
};

export const HEALTH_SCORE_MODEL_VERSION = '1.0';

export interface AssetHealthRepository {
  save(score: AssetHealthScore): Promise<AssetHealthScore>;
  findLatest(tenantId: string, assetId: string): Promise<AssetHealthScore | null>;
  findHistory(tenantId: string, assetId: string, days: number): Promise<AssetHealthScore[]>;
  findPortfolio(tenantId: string, siteId?: string): Promise<AssetHealthScore[]>;
}

export const ASSET_HEALTH_SCORE_REPOSITORY = 'ASSET_HEALTH_SCORE_REPOSITORY';
