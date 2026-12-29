import { randomBytes } from 'crypto';
import { inspect } from 'util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AiProviderName,
  AiUsageStatus,
  TenantAiCredential,
  TenantAiCredentialRepository,
  TenantAiFeatureRouting,
  TenantAiRoutingRepository,
  TenantAiUsageLogRepository,
} from '@aiopsxpert/domain';
import { EnvKmsClient, openCipher } from './encryption';
import { LlmRouter } from './llm-router';
import { LlmProviderRegistry } from './provider-registry';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider';
import { OpenAiProvider } from './providers/openai.provider';

const TENANT_ID = 'tenant-a';
const API_KEY = 'made-up-key';
/** An error may quote only a part of a key, so the tests look for this part. */
const PART_OF_KEY = 'made-up';
const PROVIDER_TEXT = 'refused by the provider';

const OK_ANSWER = {
  choices: [{ message: { content: 'pong' }, finish_reason: 'stop' }],
  data: [{ embedding: [0.5] }],
};

const refusal = (status: number) => async () => new Response(`${PROVIDER_TEXT}: ${API_KEY}`, { status });

const networkError = async (): Promise<Response> => {
  throw new TypeError('fetch failed', { cause: new Error(PROVIDER_TEXT) });
};

const errorOfFetchWithKey = async (): Promise<Response> => {
  throw new TypeError(`${PROVIDER_TEXT}: "Bearer ${API_KEY}" is not allowed`);
};

/** The parser repeats a short body in its error. */
const answerThatIsNoJson = async () => new Response(`${API_KEY} ?`, { status: 200 });

describe('LlmRouter', () => {
  const kms = new EnvKmsClient(randomBytes(32).toString('base64'));
  const fetchStandIn = vi.fn<typeof fetch>();
  /** Null means that no data encryption key is stored. */
  const loadDek = vi.fn<() => Promise<Buffer | null>>();
  const savedUnderAnotherDek = new Set<AiProviderName>();
  const inactive = new Set<AiProviderName>();
  const overItsCostLimit = new Set<AiProviderName>();
  let wrappedDek: Buffer;
  let loggedStatuses: AiUsageStatus[];

  beforeEach(async () => {
    ({ wrappedDek } = await kms.generateDek());
    loggedStatuses = [];
    loadDek.mockReset().mockImplementation(async () => wrappedDek);
    savedUnderAnotherDek.clear();
    inactive.clear();
    overItsCostLimit.clear();
    fetchStandIn.mockReset();
    vi.stubGlobal('fetch', fetchStandIn);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // A test double has only what the path under test uses.
  function stub<T>(implemented: Partial<T>): T {
    return implemented as T;
  }

  /** A router whose chain has one step for each provider, in this order. */
  async function routerWith(...providers: AiProviderName[]): Promise<LlmRouter> {
    const cipher = await openCipher(kms, wrappedDek);
    const anotherCipher = await openCipher(kms, (await kms.generateDek()).wrappedDek);
    const credentials = new Map(
      providers.map((provider) => [
        provider,
        stub<TenantAiCredential>({
          id: provider,
          tenantId: TENANT_ID,
          provider,
          apiKeyCiphertext: (savedUnderAnotherDek.has(provider) ? anotherCipher : cipher).encrypt(API_KEY),
          endpointUrl: `https://${provider}.test`,
          isActive: !inactive.has(provider),
          costCapMonthly: overItsCostLimit.has(provider) ? 0 : undefined,
        }),
      ]),
    );
    const chain = providers.map((provider, index) =>
      stub<TenantAiFeatureRouting>({ featureKey: 'wo_summary', priority: index + 1, credentialId: provider, modelId: 'model-1' }),
    );

    const registry = new LlmProviderRegistry();
    registry.register(new OpenAiProvider());
    registry.register(new OpenAiCompatibleProvider());

    return new LlmRouter(
      registry,
      stub<TenantAiCredentialRepository>({
        findById: async (_tenantId, id) => [...credentials.values()].find((credential) => credential.id === id) ?? null,
      }),
      stub<TenantAiRoutingRepository>({ loadChain: async () => chain }),
      stub<TenantAiUsageLogRepository>({
        append: async (entry) => {
          loggedStatuses.push(entry.status);
          return { ...entry, id: loggedStatuses.length };
        },
        monthToDateCost: async () => 0,
      }),
      kms,
      loadDek,
    );
  }

  const complete = (router: LlmRouter) =>
    router.complete({
      tenantId: TENANT_ID,
      featureKey: 'wo_summary',
      request: { model: 'model-1', messages: [{ role: 'user', content: 'ping' }] },
    });

  const embed = (router: LlmRouter) => router.embed(TENANT_ID, 'embedding', 'ping');

  const errorOf = (call: Promise<unknown>): Promise<unknown> =>
    call.then(
      () => undefined,
      (error: unknown) => error,
    );

  function expectNoTextOfTheProvider(error: unknown) {
    const everythingItSays = [inspect(error, { showHidden: true, depth: null }), JSON.stringify(error)].join('\n');
    expect(everythingItSays).not.toContain(PART_OF_KEY);
    expect(everythingItSays).not.toContain(PROVIDER_TEXT);
  }

  function expectOnlyOurText(error: unknown, expected: { message: string; status: number; retryable: boolean }) {
    expect(error).toMatchObject({ name: 'LlmProviderError', provider: 'self-hosted', ...expected });
    expect(error).toHaveProperty('cause', undefined);
    expectNoTextOfTheProvider(error);
  }

  const withStatus = (status: number) => `The call to self-hosted failed with status ${status}.`;
  const WITHOUT_STATUS = 'The call to self-hosted failed.';

  const FAILURES = [
    { failure: 'a refused answer', answer: refusal(401), message: withStatus(401), status: 401, retryable: false },
    { failure: 'a retryable answer', answer: refusal(500), message: withStatus(500), status: 500, retryable: true },
    { failure: 'a network error', answer: networkError, message: WITHOUT_STATUS, status: 0, retryable: false },
    { failure: 'an error of fetch', answer: errorOfFetchWithKey, message: WITHOUT_STATUS, status: 0, retryable: false },
    { failure: 'an answer that is no JSON', answer: answerThatIsNoJson, message: WITHOUT_STATUS, status: 0, retryable: false },
  ];

  it.each(FAILURES)('#306 TC1 an error of the router holds no key: $failure', async ({ answer, message, status, retryable }) => {
    fetchStandIn.mockImplementation(answer);

    const error = await errorOf(complete(await routerWith('self-hosted')));

    expect(fetchStandIn).toHaveBeenCalledTimes(1);
    expectOnlyOurText(error, { message, status, retryable });
  });

  const STATUSES = [
    { status: 408, goesOn: true, loggedStatus: 'error' },
    { status: 429, goesOn: true, loggedStatus: 'rate_limited' },
    { status: 500, goesOn: true, loggedStatus: 'error' },
    { status: 503, goesOn: true, loggedStatus: 'error' },
    { status: 400, goesOn: false, loggedStatus: 'error' },
    { status: 401, goesOn: false, loggedStatus: 'error' },
    { status: 404, goesOn: false, loggedStatus: 'error' },
  ];

  it.each(STATUSES)('#306 TC3 status $status goes on to the next step: $goesOn', async ({ status, goesOn, loggedStatus }) => {
    fetchStandIn.mockImplementationOnce(refusal(status)).mockImplementation(async () => Response.json(OK_ANSWER));

    const call = complete(await routerWith('self-hosted', 'openai'));

    if (goesOn) {
      await expect(call).resolves.toMatchObject({ text: 'pong' });
      expect(fetchStandIn).toHaveBeenLastCalledWith('https://openai.test/v1/chat/completions', expect.anything());
    } else {
      await expect(call).rejects.toMatchObject({ provider: 'self-hosted', status });
      expect(fetchStandIn).toHaveBeenCalledTimes(1);
    }
    expect(loggedStatuses).toEqual(goesOn ? [loggedStatus, 'success'] : [loggedStatus]);
  });

  it('#306 TC3 a failure without a status does not go on to the next step', async () => {
    fetchStandIn.mockImplementation(networkError);

    await expect(complete(await routerWith('self-hosted', 'openai'))).rejects.toMatchObject({ status: 0 });

    expect(fetchStandIn).toHaveBeenCalledTimes(1);
    expect(loggedStatuses).toEqual(['error']);
  });

  it.each(FAILURES.filter(({ retryable }) => !retryable))(
    '#306 TC4 embed follows the same rule: $failure',
    async ({ answer, message, status, retryable }) => {
      fetchStandIn.mockImplementation(answer);

      const error = await errorOf(embed(await routerWith('self-hosted', 'openai')));

      expect(fetchStandIn).toHaveBeenCalledTimes(1);
      expectOnlyOurText(error, { message, status, retryable });
    },
  );

  it.each(STATUSES)('#306 TC4 embed with status $status goes on to the next step: $goesOn', async ({ status, goesOn }) => {
    fetchStandIn.mockImplementationOnce(refusal(status)).mockImplementation(async () => Response.json(OK_ANSWER));

    const call = embed(await routerWith('self-hosted', 'openai'));

    if (goesOn) {
      await expect(call).resolves.toEqual([0.5]);
      expect(fetchStandIn).toHaveBeenLastCalledWith('https://openai.test/v1/embeddings', expect.anything());
    } else {
      await expect(call).rejects.toMatchObject({ provider: 'self-hosted', status });
      expect(fetchStandIn).toHaveBeenCalledTimes(1);
    }
    expect(loggedStatuses).toEqual(goesOn ? ['error', 'success'] : ['error']);
  });

  it('#306 TC4 embed answers with its own general error when the last step fails with a retryable status', async () => {
    fetchStandIn.mockImplementation(refusal(500));

    const error = await errorOf(embed(await routerWith('self-hosted')));

    expect(fetchStandIn).toHaveBeenCalledTimes(1);
    expect(error).toEqual(new Error('No embedding-capable provider available for embedding'));
    expectNoTextOfTheProvider(error);
  });

  it.each([
    { method: 'complete', call: complete },
    { method: 'embed', call: embed },
  ])('#306 an error of reading the key stays as it is: $method', async ({ call }) => {
    const router = await routerWith('self-hosted');
    const kmsFailure = new Error('The key service does not answer');
    vi.spyOn(kms, 'unwrapDek').mockRejectedValueOnce(kmsFailure);

    expect(await errorOf(call(router))).toBe(kmsFailure);
    expect(fetchStandIn).not.toHaveBeenCalled();
  });

  const unreadableKeyOf = (provider: AiProviderName) => ({
    name: 'AiCredentialUnreadableError',
    code: 'AI_CREDENTIAL_UNREADABLE',
    message: `The saved key for ${provider} cannot be read. An admin must enter it again in the AI settings.`,
  });

  // `complete` has the cases #307 TC1, TC2 and TC3; the same cases for `embed` are #307 TC5.
  describe.each([
    { method: 'complete', testCase: { named: 'TC1', nextStep: 'TC2', failure: 'TC3' }, call: complete, answer: { text: 'pong' } },
    { method: 'embed', testCase: { named: 'TC5', nextStep: 'TC5', failure: 'TC5' }, call: embed, answer: [0.5] },
  ])('an unreadable key in $method', ({ testCase, call, answer }) => {
    it.each([
      { case: 'no data key', prepare: () => loadDek.mockResolvedValue(null) },
      { case: 'another data key', prepare: () => savedUnderAnotherDek.add('self-hosted') },
    ])(`#307 ${testCase.named} an unreadable key is named: $case`, async ({ prepare }) => {
      prepare();

      const error = await errorOf(call(await routerWith('self-hosted')));

      expect(error).toMatchObject(unreadableKeyOf('self-hosted'));
      expect(error).not.toHaveProperty('cause');
      expect(fetchStandIn).not.toHaveBeenCalled();
      expect(loggedStatuses).toEqual(['error']);
    });

    it(`#307 ${testCase.nextStep} the next step answers when the first key is unreadable`, async () => {
      savedUnderAnotherDek.add('self-hosted');
      fetchStandIn.mockImplementation(async () => Response.json(OK_ANSWER));

      const response = await call(await routerWith('self-hosted', 'openai'));

      expect(response).toMatchObject(answer);
      expect(fetchStandIn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('https://openai.test/'), expect.anything());
      expect(loggedStatuses).toEqual(['error', 'success']);
    });

    it.each([
      { part: 'the database', failWith: (failure: Error) => loadDek.mockRejectedValueOnce(failure) },
      { part: 'the master key', failWith: (failure: Error) => vi.spyOn(kms, 'unwrapDek').mockRejectedValueOnce(failure) },
    ])(`#307 ${testCase.failure} a failure of $part is not an unreadable key`, async ({ failWith }) => {
      const router = await routerWith('self-hosted', 'openai');
      const failure = new Error('No answer');
      failWith(failure);

      expect(await errorOf(call(router))).toBe(failure);
      expect(fetchStandIn).not.toHaveBeenCalled();
    });
  });

  it('#307 a later step over its cost limit does not hide the unreadable key', async () => {
    savedUnderAnotherDek.add('self-hosted');
    overItsCostLimit.add('openai');

    await expect(complete(await routerWith('self-hosted', 'openai'))).rejects.toMatchObject(unreadableKeyOf('self-hosted'));

    expect(loggedStatuses).toEqual(['error', 'cost_capped']);
  });

  it.each([
    { method: 'complete', call: complete, message: 'Credential openai missing or inactive' },
    { method: 'embed', call: embed, message: 'No embedding-capable provider available for embedding' },
  ])('#307 a later step without a usable credential decides the error: $method', async ({ call, message }) => {
    savedUnderAnotherDek.add('self-hosted');
    inactive.add('openai');

    await expect(call(await routerWith('self-hosted', 'openai'))).rejects.toThrow(message);
  });

  it.each([
    { method: 'complete', call: complete, message: 'The call to openai failed with status 500.' },
    { method: 'embed', call: embed, message: 'No embedding-capable provider available for embedding' },
  ])('#307 a later step whose provider fails decides the error: $method', async ({ call, message }) => {
    savedUnderAnotherDek.add('self-hosted');
    fetchStandIn.mockImplementation(refusal(500));

    await expect(call(await routerWith('self-hosted', 'openai'))).rejects.toThrow(message);
  });
});
