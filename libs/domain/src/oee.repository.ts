import { OeeRecord } from './interfaces';

export interface OeeRepository {
  save(record: OeeRecord): Promise<OeeRecord>;
  findById(id: string, tenantId: string): Promise<OeeRecord | null>;
  findByAssetAndDate(assetId: string, date: Date, tenantId: string): Promise<OeeRecord | null>;
  findLatestForAsset(assetId: string, tenantId: string): Promise<OeeRecord | null>;
  listByAsset(assetId: string, tenantId: string, limit?: number): Promise<OeeRecord[]>;
  listBySite(siteId: string, date: Date, tenantId: string): Promise<OeeRecord[]>;
  findSummary(tenantId: string, siteId?: string, from?: Date, to?: Date): Promise<OeeRecord[]>;
}
