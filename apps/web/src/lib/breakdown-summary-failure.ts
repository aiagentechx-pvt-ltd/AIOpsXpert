import { ApiRequestError } from '@aiopsxpert/api-client';
import { readRequestFailure } from './breakdown-sla-form';

/** Why there are no figures to show. */
export type SummaryFailure = 'invalidPeriod' | 'noAccess' | 'loadFailed';

export function readSummaryFailure(error: unknown): SummaryFailure {
  // `readBreakdownQuery` leaves out filter values the API would refuse, so only the period can be invalid.
  if (error instanceof ApiRequestError && error.intlCode === 'ERROR_VALIDATION') return 'invalidPeriod';
  return readRequestFailure(error) === 'noAccess' ? 'noAccess' : 'loadFailed';
}
