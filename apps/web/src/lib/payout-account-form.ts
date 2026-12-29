import { ApiRequestError } from '@aiopsxpert/api-client';
import type { ConnectPayoutAccountRequest } from '@aiopsxpert/api-contracts';

export type PayoutAccountField = keyof ConnectPayoutAccountRequest;

/**
 * The same rules as in `libs/api-contracts`, whose request classes a browser cannot load: their decorators need
 * `reflect-metadata`. The spec compares the two.
 */
const KEY_ID = /^rzp_(test|live)_[A-Za-z0-9]{1,64}$/;
const KEY_SECRET = /^\S{1,255}$/;
const ACCOUNT_NUMBER = /^[A-Za-z0-9]{5,35}$/;

/** The answers with which the API says for certain that it changed nothing. */
const REFUSAL_CODES = [
  'ERROR_VALIDATION',
  'ERROR_UNAUTHORIZED',
  'ERROR_FORBIDDEN',
  'ERROR_NOT_FOUND',
  'ERROR_PAYOUT_CONFLICT',
  'ERROR_GATEWAY',
];

/** Text copied from the provider's page often brings spaces along. */
export function trimAccount(typed: ConnectPayoutAccountRequest): ConnectPayoutAccountRequest {
  return {
    keyId: typed.keyId.trim(),
    keySecret: typed.keySecret.trim(),
    accountNumber: typed.accountNumber.trim(),
  };
}

export function findWrongFields({ keyId, keySecret, accountNumber }: ConnectPayoutAccountRequest): PayoutAccountField[] {
  const wrongFields: PayoutAccountField[] = [];
  if (!KEY_ID.test(keyId)) wrongFields.push('keyId');
  if (!KEY_SECRET.test(keySecret)) wrongFields.push('keySecret');
  if (!ACCOUNT_NUMBER.test(accountNumber)) wrongFields.push('accountNumber');
  return wrongFields;
}

/**
 * The API's own reason for refusing a change, or `null` when the change may have been saved all the same.
 * The status alone does not tell: a proxy can answer 502 after the API has saved.
 */
export function readRefusal(error: unknown): string | null {
  if (!(error instanceof ApiRequestError) || !error.intlCode) return null;
  return REFUSAL_CODES.includes(error.intlCode) ? error.message : null;
}

/** The full address the provider calls. The API gives only the path, because it does not know its public address. */
export function webhookAddress(apiBaseUrl: string, webhookPath: string): string {
  return apiBaseUrl.replace(/\/$/, '') + webhookPath;
}
