import { ApiRequestError } from '@aiopsxpert/api-client';
import type { CreateWorkRequestRequest, SiteResponseDto } from '@aiopsxpert/api-contracts';

export type WorkRequestForm = Pick<
  CreateWorkRequestRequest,
  'title' | 'description' | 'requestedBy' | 'priority' | 'category' | 'siteId'
> & {
  /** Empty when no asset is known. That is always so today: the page has no field for it. */
  assetId: string;
};

const GENERAL_SEND_FAILURE = 'The request could not be sent. Please try again.';

/** The sites in the API's answer, which has its result inside `data`, although `SiteClient` types it as the list itself. */
export function readSites(answer: unknown): SiteResponseDto[] {
  const sites = (answer as { data?: SiteResponseDto[] } | undefined)?.data;
  if (!Array.isArray(sites)) throw new Error('The answer has no list of sites');
  return sites;
}

export function toWorkRequest({ assetId, ...request }: WorkRequestForm): CreateWorkRequestRequest {
  // The API refuses an empty asset id.
  return assetId ? { ...request, assetId } : request;
}

/** Why a request was not sent. The API's message helps the user only when the request itself was refused. */
export function readSendFailure(error: unknown): string {
  const isRefused = error instanceof ApiRequestError && error.status >= 400 && error.status <= 499;
  return isRefused ? error.message : GENERAL_SEND_FAILURE;
}
