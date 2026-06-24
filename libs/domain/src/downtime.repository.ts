import { DowntimeRecord } from './index';

export interface DowntimeRepository {
  findById(tenantId: string, id: string): Promise<DowntimeRecord | null>;
  findByAssetId(tenantId: string, assetId: string): Promise<DowntimeRecord[]>;
  findByTenantSince(tenantId: string, fromDate: Date): Promise<DowntimeRecord[]>;
  findActiveByAssetId(tenantId: string, assetId: string): Promise<DowntimeRecord | null>;
  save(record: DowntimeRecord): Promise<DowntimeRecord>;
  getMetrics(tenantId: string, assetId: string, fromDate: Date): Promise<{
    mttrMinutes: number;
    mtbfMinutes: number;
    availabilityPercent: number;
    totalDowntimeMinutes: number;
    failureCount: number;
  }>;
}
