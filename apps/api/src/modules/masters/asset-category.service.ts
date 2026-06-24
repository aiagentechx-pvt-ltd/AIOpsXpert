import { Injectable, Inject } from '@nestjs/common';
import {
  ASSET_CATEGORY_REPOSITORY,
  AssetCategoryRepository,
  AssetCategory,
  AssetCategoryApprovalStatus,
  TenantContext,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AssetCategoryService {
  constructor(
    @Inject(ASSET_CATEGORY_REPOSITORY)
    private readonly categoryRepository: AssetCategoryRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listCategories(approvalStatus?: AssetCategoryApprovalStatus): Promise<AssetCategory[]> {
    if (approvalStatus) {
      return this.categoryRepository.findByApprovalStatus(this.tenantId, approvalStatus);
    }
    return this.categoryRepository.list(this.tenantId);
  }

  async createCategory(data: any): Promise<AssetCategory> {
    return this.categoryRepository.save({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId,
      approvalStatus: data.approvalStatus ?? 'active',
      regulatoryApprovals: data.regulatoryApprovals ?? [],
    } as AssetCategory);
  }

  async updateApproval(
    id: string,
    update: {
      approvalStatus: AssetCategoryApprovalStatus;
      regulatoryApprovals?: string[];
      approvedBy?: string;
    },
  ): Promise<AssetCategory> {
    const existing = await this.categoryRepository.findById(this.tenantId, id);
    if (!existing) throw new EntityNotFoundError('AssetCategory', id);

    return this.categoryRepository.updateApproval(this.tenantId, id, {
      ...update,
      approvedAt: new Date(),
    });
  }

  /**
   * Guards asset creation — rejects if the category is restricted or retired.
   * Called by AssetService before persisting a new asset.
   */
  async assertCategoryIsActive(categoryId: string): Promise<void> {
    const category = await this.categoryRepository.findById(this.tenantId, categoryId);
    if (!category) throw new EntityNotFoundError('AssetCategory', categoryId);
    if (category.approvalStatus === 'restricted' || category.approvalStatus === 'retired') {
      throw new Error(
        `Asset category "${category.name}" is ${category.approvalStatus} and cannot accept new assets`,
      );
    }
  }
}
