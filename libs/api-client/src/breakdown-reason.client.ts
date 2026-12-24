import { BaseApiClient } from './base.client';
import {
  BaseResponse,
  BreakdownReasonResponse,
  CreateBreakdownReasonRequest,
  UpdateBreakdownReasonRequest
} from '@aiopsxpert/api-contracts';

const PICKER_PATH = '/breakdown-reasons';
const SETTINGS_PATH = '/settings/breakdown-reasons';

/** The API wraps every result in `data`. A failed request throws in the base client, so `data` is always there. */
interface SuccessResponse<T> extends BaseResponse<T> {
  data: T;
}

/** The tenant's breakdown reason list. Everything except `listActive` needs the `settings:manage` permission. */
export class BreakdownReasonClient extends BaseApiClient {
  /** The reasons a user can pick, ordered by name. */
  async listActive(): Promise<BreakdownReasonResponse[]> {
    const response = await this.get<SuccessResponse<BreakdownReasonResponse[]>>(PICKER_PATH);
    return response.data;
  }

  /** Every reason, deactivated ones included, ordered by name. */
  async listAll(): Promise<BreakdownReasonResponse[]> {
    const response = await this.get<SuccessResponse<BreakdownReasonResponse[]>>(SETTINGS_PATH);
    return response.data;
  }

  async create(dto: CreateBreakdownReasonRequest): Promise<BreakdownReasonResponse> {
    const response = await this.post<SuccessResponse<BreakdownReasonResponse>>(SETTINGS_PATH, dto);
    return response.data;
  }

  async update(id: string, dto: UpdateBreakdownReasonRequest): Promise<BreakdownReasonResponse> {
    const response = await this.patch<SuccessResponse<BreakdownReasonResponse>>(`${SETTINGS_PATH}/${id}`, dto);
    return response.data;
  }
}
