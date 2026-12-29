import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from './api-request.error';
import { BaseApiClient } from './base.client';

function errorEnvelope(message: unknown, intlCode: string): string {
  return JSON.stringify({ success: false, data: null, error: { code: 'ANY_CODE', message }, intlCode });
}

function clientWhoseApiAnswers(status: number, body: string): BaseApiClient {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async () => new Response(body, { status })),
  );
  return new BaseApiClient('/api');
}

async function failureOf(request: Promise<unknown>): Promise<unknown> {
  return request.then(
    () => undefined,
    (error: unknown) => error,
  );
}

describe('BaseApiClient failures', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('#207 TC1 a failed request says its status, code and message', async () => {
    const conflictMessage = 'BreakdownSlaTarget high expected version 1, received 2';
    const client = clientWhoseApiAnswers(409, errorEnvelope(conflictMessage, 'ERROR_VERSION_CONFLICT'));

    const failure = await failureOf(client.put('/settings/breakdown-sla-targets', {}));

    expect(failure).toBeInstanceOf(ApiRequestError);
    expect(failure).toMatchObject({ status: 409, intlCode: 'ERROR_VERSION_CONFLICT', message: conflictMessage });
  });

  it('#207 TC2 every field message of a validation error is kept', async () => {
    const fieldMessages = ['name should not be empty', 'expectedVersion must be an integer number'];
    const client = clientWhoseApiAnswers(400, errorEnvelope(fieldMessages, 'ERROR_VALIDATION'));

    const failure = await failureOf(client.post('/settings/breakdown-reasons', {}));

    expect(failure).toMatchObject({
      status: 400,
      message: 'name should not be empty; expectedVersion must be an integer number',
    });
  });

  it.each([
    ['an HTML page', '<html>Bad gateway</html>'],
    ['an empty body', ''],
    ['null', 'null'],
    ['JSON without an error', '{"success":false}'],
    ['an empty list of messages', errorEnvelope([], 'ERROR_VALIDATION')],
    ['a message that is not text', errorEnvelope({ field: 'name' }, 'ERROR_VALIDATION')],
  ])('#207 TC3 an unreadable error response still says its status (%s)', async (_bodyKind, body) => {
    const failure = await failureOf(clientWhoseApiAnswers(502, body).get('/assets'));

    expect(failure).toBeInstanceOf(ApiRequestError);
    expect(failure).toMatchObject({ status: 502, message: 'Request failed with status 502' });
  });

  it('#207 TC4 a failed download fails the same way', async () => {
    const client = clientWhoseApiAnswers(403, errorEnvelope('Missing permission', 'ERROR_FORBIDDEN'));

    const failure = await failureOf(client.getBlob('/calibration/certificates/cert-1/pdf'));

    expect(failure).toBeInstanceOf(ApiRequestError);
    expect(failure).toMatchObject({ status: 403, intlCode: 'ERROR_FORBIDDEN', message: 'Missing permission' });
  });
});

describe('BaseApiClient answers', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['204', new Response(null, { status: 204 })],
    ['an empty 200', new Response('')],
  ])('#308 TC2 a successful answer without a body is not an error: %s', async (_answerKind, answer) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer));

    await expect(new BaseApiClient('/api').delete('/settings/ai/credentials/1')).resolves.toBeUndefined();
  });

  it('#308 a successful answer that is not JSON still fails', async () => {
    const client = clientWhoseApiAnswers(200, '<html>Sign in to the network</html>');

    await expect(client.get('/assets')).rejects.toBeInstanceOf(SyntaxError);
  });
});
