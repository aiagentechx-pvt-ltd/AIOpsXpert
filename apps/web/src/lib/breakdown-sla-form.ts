import { ApiRequestError } from '@aiopsxpert/api-client';
import { WorkOrderPriority } from '@aiopsxpert/domain';

/** The order the settings screen lists them in, most urgent first. */
export const SLA_PRIORITIES = [
  WorkOrderPriority.Critical,
  WorkOrderPriority.High,
  WorkOrderPriority.Medium,
  WorkOrderPriority.Low
];

/**
 * 30 days. The same as in `libs/api-contracts`, whose own constant a browser cannot load: it comes with
 * the request classes, whose decorators need `reflect-metadata`. The spec keeps the two equal.
 */
export const MAX_SLA_TARGET_MINUTES = 43_200;

const ONLY_DIGITS = /^\d+$/;

/** What to tell the user about a failed request. */
export type RequestFailure = 'conflict' | 'noAccess' | 'failed';

/** The minutes the user typed, or `null` when they are not a whole number from 1 to `MAX_SLA_TARGET_MINUTES`. */
export function parseSlaMinutes(text: string): number | null {
  const digits = text.trim();
  if (!ONLY_DIGITS.test(digits)) return null;
  const minutes = Number(digits);
  return minutes >= 1 && minutes <= MAX_SLA_TARGET_MINUTES ? minutes : null;
}

export function readRequestFailure(error: unknown): RequestFailure {
  if (!(error instanceof ApiRequestError)) return 'failed';
  if (error.intlCode === 'ERROR_VERSION_CONFLICT') return 'conflict';
  if (error.intlCode === 'ERROR_FORBIDDEN') return 'noAccess';
  return 'failed';
}
