import { BaseResponse } from '@aiopsxpert/api-contracts';

const MESSAGE_SEPARATOR = '; ';

/** The API refused or failed a request. `message` is the API's own, in English. */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** What went wrong, such as `ERROR_VERSION_CONFLICT`; absent when the answer did not come from the API itself. */
    readonly intlCode?: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/**
 * Reads the error envelope described in `ERROR_HANDLING.md`. Only `message` is checked, because its shape varies;
 * `intlCode` is taken as the API sends it.
 */
export async function readApiRequestError(response: Response): Promise<ApiRequestError> {
  const envelope = await readEnvelope(response);
  const message = readMessage(envelope?.error?.message) || `Request failed with status ${response.status}`;
  return new ApiRequestError(message, response.status, envelope?.intlCode);
}

async function readEnvelope(response: Response): Promise<BaseResponse | null> {
  try {
    return await response.json();
  } catch {
    // A proxy in front of the API answers in HTML or with no body; the status is then all there is to report.
    return null;
  }
}

/** Field validation answers with a list of messages, one for each broken rule. */
function readMessage(message: unknown): string {
  if (Array.isArray(message)) return message.join(MESSAGE_SEPARATOR);
  return typeof message === 'string' ? message : '';
}
