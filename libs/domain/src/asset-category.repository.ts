import { AssetCategory, AssetCategoryApprovalStatus } from './index';

export interface AssetCategoryRepository {
  save(category: AssetCategory): Promise<AssetCategory>;
  findById(tenantId: string, id: string): Promise<AssetCategory | null>;
  findByName(tenantId: string, name: string): Promise<AssetCategory | null>;
  list(tenantId: string): Promise<AssetCategory[]>;
  findAll(tenantId: string): Promise<AssetCategory[]>;
  findByApprovalStatus(tenantId: string, status: AssetCategoryApprovalStatus): Promise<AssetCategory[]>;
  updateApproval(
    tenantId: string,
    id: string,
    update: {
      approvalStatus: AssetCategoryApprovalStatus;
      regulatoryApprovals?: string[];
      approvedBy?: string;
      approvedAt?: Date;
    },
  ): Promise<AssetCategory>;
}

