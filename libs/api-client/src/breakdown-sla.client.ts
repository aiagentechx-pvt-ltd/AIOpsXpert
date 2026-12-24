import { BaseApiClient } from './base.client';
import { BreakdownSlaTargetResponse, SaveBreakdownSlaTargetsRequest } from '@aiopsxpert/api-contracts';

const TARGETS_PATH = '/settings/breakdown-sla-targets';

/** Not `BaseResponse`, whose `data` is optional: a failed request throws in the base client, so `data` is always here. */
interface TargetsEnvelope {
  data: BreakdownSlaTargetResponse[];
}

/** The tenant's breakdown SLA targets. Both calls need the `settings:manage` permission. */
export class BreakdownSlaClient extends BaseApiClient {
  /** A priority without a target is left out. */
  async list(): Promise<BreakdownSlaTargetResponse[]> {
    const response = await this.get<TargetsEnvelope>(TARGETS_PATH);
    return response.data;
  }

  /** Saves every target in the request or none, and returns all the tenant's targets with their new versions. */
  async saveAll(dto: SaveBreakdownSlaTargetsRequest): Promise<BreakdownSlaTargetResponse[]> {
    const response = await this.put<TargetsEnvelope>(TARGETS_PATH, dto);
    return response.data;
  }
}
