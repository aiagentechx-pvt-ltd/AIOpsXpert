import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiSettingsClient } from './ai-settings.client';

const AI_SETTINGS_URL = '/api/settings/ai';
const CREDENTIAL_ID = 'credential/1';
const CREDENTIAL_URL = `${AI_SETTINGS_URL}/credentials/credential%2F1`;
const NEW_CREDENTIAL = { provider: 'openai' as const, apiKey: 'new-key' };
const ROUTING_CHAIN = [{ priority: 1, credentialId: CREDENTIAL_ID, modelId: 'model-1' }];

interface ClientCall {
  call: string;
  send: (client: AiSettingsClient) => Promise<unknown>;
  method: string;
  url: string;
  body?: object;
}

const CALLS_WITH_AN_ANSWER: ClientCall[] = [
  {
    call: 'listCredentials',
    send: (client) => client.listCredentials(),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/credentials`,
  },
  {
    call: 'createCredential',
    send: (client) => client.createCredential(NEW_CREDENTIAL),
    method: 'POST',
    url: `${AI_SETTINGS_URL}/credentials`,
    body: NEW_CREDENTIAL,
  },
  {
    call: 'rotateCredential',
    send: (client) => client.rotateCredential(CREDENTIAL_ID, 'new-key'),
    method: 'PUT',
    url: `${CREDENTIAL_URL}/rotate`,
    body: { apiKey: 'new-key' },
  },
  {
    call: 'testCredential',
    send: (client) => client.testCredential(CREDENTIAL_ID, 'model-1'),
    method: 'POST',
    url: `${CREDENTIAL_URL}/test`,
    body: { modelId: 'model-1' },
  },
  {
    call: 'listRouting',
    send: (client) => client.listRouting(),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/routing`,
  },
  {
    call: 'replaceRouting',
    send: (client) => client.replaceRouting('summary', ROUTING_CHAIN),
    method: 'PUT',
    url: `${AI_SETTINGS_URL}/routing/summary`,
    body: { chain: ROUTING_CHAIN },
  },
  {
    call: 'listUsage',
    send: (client) => client.listUsage(200),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/usage?limit=200`,
  },
  {
    call: 'listProviders',
    send: (client) => client.listProviders(),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/providers`,
  },
  {
    call: 'listModelsForProvider',
    send: (client) => client.listModelsForProvider('openai'),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/providers/openai/models`,
  },
  {
    call: 'listAllModels',
    send: (client) => client.listAllModels(),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/models`,
  },
  {
    call: 'listRecommendedModels',
    send: (client) => client.listRecommendedModels('summary'),
    method: 'GET',
    url: `${AI_SETTINGS_URL}/models/recommended/summary`,
  },
];

function answerWith(response: Response) {
  const fetchFromApi = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchFromApi);
  return fetchFromApi;
}

describe('AiSettingsClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(CALLS_WITH_AN_ANSWER)(
    '#308 TC1 the AI settings client gives the data of the answer: $call',
    async ({ send, method, url, body }) => {
      const sentByApi = { sentByApi: true };
      const fetchFromApi = answerWith(new Response(JSON.stringify({ success: true, data: sentByApi })));

      expect(await send(new AiSettingsClient('/api'))).toEqual(sentByApi);

      expect(fetchFromApi).toHaveBeenCalledWith(url, expect.objectContaining({ method, body: body && JSON.stringify(body) }));
    },
  );

  it('#308 TC2 a successful answer without a body is not an error: revoking a key', async () => {
    const fetchFromApi = answerWith(new Response(null, { status: 204 }));

    await expect(new AiSettingsClient('/api').deleteCredential(CREDENTIAL_ID)).resolves.toBeUndefined();

    expect(fetchFromApi).toHaveBeenCalledWith(CREDENTIAL_URL, expect.objectContaining({ method: 'DELETE' }));
  });
});
