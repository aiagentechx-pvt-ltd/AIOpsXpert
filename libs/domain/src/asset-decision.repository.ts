import { AssetDecision } from './index';

export interface AssetDecisionRepository {
  findByAssetId(tenantId: string, assetId: string): Promise<AssetDecision[]>;
  findLatestByAssetId(tenantId: string, assetId: string): Promise<AssetDecision | null>;
  save(decision: AssetDecision): Promise<AssetDecision>;
}
