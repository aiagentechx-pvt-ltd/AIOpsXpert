import { BaseApiClient } from './base.client';
import { CreateAssetCategoryRequest, AssetCategoryResponse } from '@aiopsxpert/api-contracts';

export class AssetCategoryClient extends BaseApiClient {
  public static readonly BASE_PATH = 'asset-categories';
  public static readonly ROUTES = {
    LIST: '',
    CREATE: '',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listCategories(): Promise<AssetCategoryResponse[]> {
    return this.get<AssetCategoryResponse[]>(`/${AssetCategoryClient.BASE_PATH}${AssetCategoryClient.ROUTES.LIST}`);
  }

  async createCategory(dto: CreateAssetCategoryRequest): Promise<AssetCategoryResponse> {
    return this.post<AssetCategoryResponse>(`/${AssetCategoryClient.BASE_PATH}${AssetCategoryClient.ROUTES.CREATE}`, dto);
  }
}
