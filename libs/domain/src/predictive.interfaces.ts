import { TenantScoped } from './interfaces';

export enum TrendDirection {
  Increasing = 'increasing',
  Decreasing = 'decreasing',
  Stable = 'stable',
  Volatile = 'volatile'
}

export interface TrendAnalysis extends TenantScoped {
  [key: string]: any;
  id: string;
  assetId: string;
  readingType: string;
  direction: TrendDirection;
  slope: number;
  confidence: number; // 0-1
  periodStart: Date;
  periodEnd: Date;
}


export interface ModelReadiness extends TenantScoped {
  assetId: string;
  readingType: string;
  dataPointsCount: number;
  isReady: boolean;
  requiredPoints: number;
}

export interface AnomalyDetection extends TenantScoped {
  [key: string]: any;
  id: string;
  assetId: string;
  readingType: string;
  anomalyScore: number; // 0-1
  isAnomaly: boolean;
  detectedAt: Date;
  readingValue: number;
  expectedValue: number;
  confidence: number;
}

export interface AssetBaseline extends TenantScoped {
  assetId: string;
  readingType: string;
  mean: number;
  stdDev: number;
  p95: number;
  p99: number;
  updatedAt: Date;
}

