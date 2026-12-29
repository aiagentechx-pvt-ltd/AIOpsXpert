import { ApiRequestError } from '@aiopsxpert/api-client';

export type WorkOrderFailure = 'notFound' | 'failed';

/** Only a 404 says that the work order does not exist. After any other failure it may well exist. */
export function readWorkOrderFailure(error: unknown): WorkOrderFailure {
  return error instanceof ApiRequestError && error.status === 404 ? 'notFound' : 'failed';
}
