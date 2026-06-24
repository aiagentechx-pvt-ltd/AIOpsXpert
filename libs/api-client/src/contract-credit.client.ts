import { BaseApiClient } from './base.client';

export class ContractCreditClient extends BaseApiClient {
  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listByContract(
    contractId: string,
    params?: { status?: string; from?: string; to?: string },
  ): Promise<any[]> {
    const qs = params
      ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null) as [string, string][]).toString()
      : '';
    return this.get<any[]>(`/credits/contract/${contractId}${qs}`);
  }

  async listByAsset(assetId: string): Promise<any[]> {
    return this.get<any[]>(`/credits/asset/${assetId}`);
  }

  async getById(id: string): Promise<any> {
    return this.get<any>(`/credits/${id}`);
  }

  async claim(id: string, claimedBy: string): Promise<any> {
    return this.post<any>(`/credits/${id}/claim`, { claimedBy });
  }

  async dispute(id: string, notes: string): Promise<any> {
    return this.post<any>(`/credits/${id}/dispute`, { notes });
  }

  async void(id: string, notes?: string): Promise<any> {
    return this.post<any>(`/credits/${id}/void`, { notes });
  }

  async recompute(id: string, breachMinutes: number, breachEndedAt?: string): Promise<any> {
    return this.post<any>(`/credits/${id}/recompute`, { breachMinutes, breachEndedAt });
  }

  async triggerBreach(data: {
    assetId: string;
    workOrderId?: string;
    breachMinutes: number;
    breachStartedAt: string;
    breachEndedAt?: string;
  }): Promise<any> {
    return this.post<any>('/credits/breach', data);
  }
}
