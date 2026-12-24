import { BaseApiClient } from './base.client';
import {
  BreakdownAnalyticsQueryDto,
  BreakdownFilterOptionsResponse,
  BreakdownSummaryResponse
} from '@aiopsxpert/api-contracts';

const BASE_PATH = '/breakdown-control-center';

/** Not `BaseResponse`, whose `data` is optional: a failed request throws in the base client, so `data` is always here. */
interface SuccessEnvelope<Result> {
  data: Result;
}

/** Breakdown KPIs and the values their filters can take, limited by the API to the sites the user may see. */
export class BreakdownControlCenterClient extends BaseApiClient {
  async getSummary(query: BreakdownAnalyticsQueryDto): Promise<BreakdownSummaryResponse> {
    const response = await this.get<SuccessEnvelope<BreakdownSummaryResponse>>(
      `${BASE_PATH}/summary?${toSearchParams(query)}`
    );
    return response.data;
  }

  async getFilterOptions(): Promise<BreakdownFilterOptionsResponse> {
    const response = await this.get<SuccessEnvelope<BreakdownFilterOptionsResponse>>(`${BASE_PATH}/filter-options`);
    return response.data;
  }
}

/** Repeats the parameter for each value of a list, which the base client's `params` option cannot do. */
function toSearchParams(query: BreakdownAnalyticsQueryDto): URLSearchParams {
  const searchParams = new URLSearchParams();
  // `Object.entries` types these values as `any`, so a new kind of field in the query must be added here by hand.
  const fields: Array<[string, string | string[] | undefined]> = Object.entries(query);
  for (const [name, value] of fields) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [value];
    values.forEach((each) => searchParams.append(name, each));
  }
  return searchParams;
}
