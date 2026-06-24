/**
 * Predictive V2 — shift-aware, state-clustered, robust-statistics anomaly
 * detection. Lives alongside the v1 path so we can ship behind the
 * `PREDICTIVE_V2_ENABLED` env flag and roll back instantly.
 *
 * Why V2 names: the v1 `AssetBaseline` interface and `AssetBaselineEntity`
 * already exist on a different schema. Keeping them untouched avoids a
 * data-migration risk during pilot rollout.
 *
 * See [[project-anomaly-detection-design]] for the design rationale and the
 * Phase 4 review §6/§7 for the operational requirements this satisfies.
 */

export type OperatingStateLabel = 'idle' | 'low_load' | 'high_load' | 'shutdown' | 'unknown';

export type DayType = 'weekday' | 'weekend' | 'holiday' | 'planned_shutdown';

export type DetectorKind =
  | 'robust_z'
  | 'log_robust_z'
  | 'percentile'
  | 'cluster_percentile';

export interface AssetOperatingStateV2 {
  id: string;
  tenantId: string;
  assetId: string;
  stateLabel: OperatingStateLabel;
  /** Cluster centroid in feature space (typically [value, dvalue/dt, lag-1, …]). */
  centroidVector: number[];
  sampleCount: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

export interface AssetBaselineV2 {
  id: string;
  tenantId: string;
  assetId: string;
  readingType: string;
  shiftId?: string;
  dayType: DayType;
  operatingStateId?: string;
  ewmaMean: number;
  ewmaVariance: number;
  /** Median absolute deviation — drives the robust-z detector. */
  mad: number;
  median: number;
  p99: number;
  p01: number;
  /** EWMA decay factor (alpha). Smaller = slower-moving baseline. */
  decayFactor: number;
  sampleCount: number;
  updatedAt: Date;
}

export interface DetectorConfigV2 {
  id: string;
  tenantId: string;
  assetId: string;
  readingType: string;
  detectorKind: DetectorKind;
  /** Threshold semantics depend on `detectorKind`: σ-multiplier, percentile, etc. */
  thresholdValue: number;
  evaluatedAt: Date;
}

export interface DriftEvent {
  id: string;
  tenantId: string;
  assetId: string;
  readingType: string;
  baselineId: string;
  /** Kolmogorov–Smirnov statistic. */
  ksStatistic: number;
  pValue: number;
  detectedAt: Date;
  retrainQueued: boolean;
}

// ── repository tokens (declared here to avoid touching repository.tokens.ts) ──

export const ASSET_OPERATING_STATE_V2_REPOSITORY = Symbol('ASSET_OPERATING_STATE_V2_REPOSITORY');
export const ASSET_BASELINE_V2_REPOSITORY = Symbol('ASSET_BASELINE_V2_REPOSITORY');
export const DETECTOR_CONFIG_V2_REPOSITORY = Symbol('DETECTOR_CONFIG_V2_REPOSITORY');
export const DRIFT_EVENT_REPOSITORY = Symbol('DRIFT_EVENT_REPOSITORY');

export interface AssetOperatingStateV2Repository {
  upsert(state: AssetOperatingStateV2): Promise<AssetOperatingStateV2>;
  findByAsset(tenantId: string, assetId: string): Promise<AssetOperatingStateV2[]>;
}

export interface AssetBaselineV2LookupKey {
  tenantId: string;
  assetId: string;
  readingType: string;
  shiftId?: string;
  dayType: DayType;
  operatingStateId?: string;
}

export interface AssetBaselineV2Repository {
  upsert(baseline: AssetBaselineV2): Promise<AssetBaselineV2>;
  findOne(key: AssetBaselineV2LookupKey): Promise<AssetBaselineV2 | null>;
  /** Reset (zero out streaming stats) for every baseline matching the key prefix. */
  resetForAsset(tenantId: string, assetId: string, readingType?: string): Promise<number>;
  findByAsset(tenantId: string, assetId: string): Promise<AssetBaselineV2[]>;
}

export interface DetectorConfigV2Repository {
  upsert(config: DetectorConfigV2): Promise<DetectorConfigV2>;
  findOne(tenantId: string, assetId: string, readingType: string): Promise<DetectorConfigV2 | null>;
}

export interface DriftEventRepository {
  save(event: DriftEvent): Promise<DriftEvent>;
  recentForAsset(tenantId: string, assetId: string, since: Date): Promise<DriftEvent[]>;
}
