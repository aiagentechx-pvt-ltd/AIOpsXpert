import { BaseApiClient } from './base.client';
import { CreateSiteDto, SiteResponseDto } from '@aiopsxpert/api-contracts';

export class SiteClient extends BaseApiClient {
  public static readonly BASE_PATH = 'sites';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    UPDATE: ':id',
    DELETE: ':id',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listSites(): Promise<SiteResponseDto[]> {
    return this.get<SiteResponseDto[]>(`/${SiteClient.BASE_PATH}${SiteClient.ROUTES.LIST}`);
  }

  async getSite(id: string): Promise<SiteResponseDto> {
    return this.get<SiteResponseDto>(`/${SiteClient.BASE_PATH}/${SiteClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createSite(dto: CreateSiteDto): Promise<SiteResponseDto> {
    return this.post<SiteResponseDto>(`/${SiteClient.BASE_PATH}${SiteClient.ROUTES.CREATE}`, dto);
  }

  async updateSite(id: string, dto: Partial<CreateSiteDto>): Promise<SiteResponseDto> {
    return this.patch<SiteResponseDto>(`/${SiteClient.BASE_PATH}/${SiteClient.ROUTES.UPDATE.replace(':id', id)}`, dto);
  }

  async deleteSite(id: string): Promise<void> {
    return this.delete<void>(`/${SiteClient.BASE_PATH}/${SiteClient.ROUTES.DELETE.replace(':id', id)}`);
  }
}
