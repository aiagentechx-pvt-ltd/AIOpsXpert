import { BaseApiClient } from './base.client';
import { 
  AssetResponseDto, 
  CreateAssetDto, 
  InitiateTransferDto, 
  ReceiveTransferDto, 
  AssetTransferResponseDto,
  ReportDowntimeDto,
  ResolveDowntimeDto,
  DowntimeResponseDto,
  AssetMetricsResponseDto,
  LinkAssetContractRequest
} from '@aiopsxpert/api-contracts';

export class AssetClient extends BaseApiClient {
  public static readonly BASE_PATH = 'assets';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    LINK_CONTRACT: ':id/contract',
    INITIATE_TRANSFER: ':assetId/transfers',
    RECEIVE_TRANSFER: ':assetId/transfers/:transferId/receive',
    TRANSFER_HISTORY: ':assetId/transfers',
    PENDING_TRANSFERS: 'transfers/pending',
    REPORT_DOWNTIME: ':assetId/downtime',
    RESOLVE_DOWNTIME: ':assetId/downtime/:downtimeId/resolve',
    METRICS: ':assetId/metrics',
    INITIATE_DECISION: ':assetId/decisions',
    ASSET_DECISIONS: ':assetId/decisions',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  // --- Assets ---

  async listAssets(): Promise<AssetResponseDto[]> {
    return this.get<AssetResponseDto[]>(`/${AssetClient.BASE_PATH}${AssetClient.ROUTES.LIST}`);
  }

  async getAsset(id: string): Promise<AssetResponseDto> {
    return this.get<AssetResponseDto>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createAsset(dto: CreateAssetDto): Promise<AssetResponseDto> {
    return this.post<AssetResponseDto>(`/${AssetClient.BASE_PATH}${AssetClient.ROUTES.CREATE}`, dto);
  }

  /** Sets how the tenant holds the asset and under which contract. Needs `settings:manage`. */
  async linkContract(id: string, request: LinkAssetContractRequest): Promise<AssetResponseDto> {
    const path = `/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.LINK_CONTRACT.replace(':id', id)}`;
    const response = await this.put<{ data: AssetResponseDto }>(path, request);
    return response.data;
  }

  // --- Transfers ---

  async initiateTransfer(assetId: string, dto: InitiateTransferDto): Promise<AssetTransferResponseDto> {
    return this.post<AssetTransferResponseDto>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.INITIATE_TRANSFER.replace(':assetId', assetId)}`, dto);
  }

  async receiveTransfer(assetId: string, transferId: string, dto: ReceiveTransferDto): Promise<AssetTransferResponseDto> {
    return this.post<AssetTransferResponseDto>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.RECEIVE_TRANSFER.replace(':assetId', assetId).replace(':transferId', transferId)}`, dto);
  }

  async getTransferHistory(assetId: string): Promise<AssetTransferResponseDto[]> {
    return this.get<AssetTransferResponseDto[]>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.TRANSFER_HISTORY.replace(':assetId', assetId)}`);
  }

  async getPendingTransfers(): Promise<AssetTransferResponseDto[]> {
    return this.get<AssetTransferResponseDto[]>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.PENDING_TRANSFERS}`);
  }

  // --- Downtime & Metrics ---

  async reportDowntime(assetId: string, dto: ReportDowntimeDto): Promise<DowntimeResponseDto> {
    return this.post<DowntimeResponseDto>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.REPORT_DOWNTIME.replace(':assetId', assetId)}`, dto);
  }

  async resolveDowntime(assetId: string, downtimeId: string, dto: ResolveDowntimeDto): Promise<DowntimeResponseDto> {
    return this.post<DowntimeResponseDto>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.RESOLVE_DOWNTIME.replace(':assetId', assetId).replace(':downtimeId', downtimeId)}`, dto);
  }

  async getMetrics(assetId: string, days: number = 30): Promise<AssetMetricsResponseDto> {
    return this.get<AssetMetricsResponseDto>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.METRICS.replace(':assetId', assetId)}`, {
      params: { days: days.toString() }
    });
  }

  // --- Postmortem / Decision ---

  async initiateDecision(assetId: string, data: any): Promise<any> {
    return this.post<any>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.INITIATE_DECISION.replace(':assetId', assetId)}`, data);
  }

  async getAssetDecisions(assetId: string): Promise<any[]> {
    return this.get<any[]>(`/${AssetClient.BASE_PATH}/${AssetClient.ROUTES.ASSET_DECISIONS.replace(':assetId', assetId)}`);
  }
}
