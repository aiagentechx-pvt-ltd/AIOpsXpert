import { AssetTransferLog, AssetTransferStatus } from './index';

export interface AssetTransferLogRepository {
  findById(tenantId: string, id: string): Promise<AssetTransferLog | null>;
  findByAssetId(tenantId: string, assetId: string): Promise<AssetTransferLog[]>;
  findActiveTransfer(tenantId: string, assetId: string): Promise<AssetTransferLog | null>;
  findPendingByTenant(tenantId: string): Promise<AssetTransferLog[]>;
  save(log: AssetTransferLog): Promise<AssetTransferLog>;
}
