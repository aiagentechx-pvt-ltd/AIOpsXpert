import { randomBytes } from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TenantAiCredential,
  TenantAiCredentialRepository,
  TenantAiFeatureRouting,
  TenantAiRoutingRepository,
  TenantAiUsageLog,
  TenantAiUsageLogRepository,
  TenantDekRepository,
} from '@aiopsxpert/domain';
import {
  EnvKmsClient,
  LlmProvider,
  LlmProviderRegistry,
  LlmRequest,
  LlmResponse,
  LlmRouter,
  ProviderInvokeContext,
  openCipher,
} from '@aiopsxpert/ai';

const TENANT_ID = 'tenant-a';
const FEATURE_KEY = 'wo_drafting';
const KEY_UNREADABLE = { ok: false, error: 'This key cannot be read. Enter it again.' };

class InMemoryCredentialRepository implements TenantAiCredentialRepository {
  private readonly credentials = new Map<string, TenantAiCredential>();

  async findById(tenantId: string, id: string) {
    const credential = this.credentials.get(id);
    return credential?.tenantId === tenantId ? credential : null;
  }

  async listByTenant(tenantId: string) {
    return [...this.credentials.values()].filter((credential) => credential.tenantId === tenantId);
  }

  async upsert(credential: TenantAiCredential) {
    const saved = { ...credential, id: credential.id || `credential-${this.credentials.size + 1}` };
    this.credentials.set(saved.id, saved);
    return saved;
  }

  async delete(_tenantId: string, id: string) {
    this.credentials.delete(id);
  }

  async markRotated(tenantId: string, id: string, apiKeyCiphertext: Buffer) {
    const credential = await this.findById(tenantId, id);
    if (credential) this.credentials.set(id, { ...credential, apiKeyCiphertext });
  }
}

class InMemoryRoutingRepository implements TenantAiRoutingRepository {
  private chain: TenantAiFeatureRouting[] = [];

  async loadChain() {
    return this.chain;
  }

  async listByTenant() {
    return this.chain;
  }

  async replaceChain(_tenantId: string, _featureKey: string, chain: TenantAiFeatureRouting[]) {
    this.chain = chain;
  }
}

class InMemoryUsageLogRepository implements TenantAiUsageLogRepository {
  async append(entry: Omit<TenantAiUsageLog, 'id'>) {
    return { ...entry, id: 1 };
  }

  async monthToDateCost() {
    return 0;
  }

  async recent() {
    return [];
  }
}

/** Keeps the key that was stored first, as the unique index of the table does. */
class InMemoryDekRepository implements TenantDekRepository {
  readonly stored = new Map<string, Buffer>();

  async find(tenantId: string) {
    return this.stored.get(tenantId) ?? null;
  }

  async createIfAbsent(tenantId: string, wrappedDek: Buffer) {
    const storedDek = this.stored.get(tenantId) ?? wrappedDek;
    this.stored.set(tenantId, storedDek);
    return storedDek;
  }
}

/** Notes the key of every call, and answers unless `failure` is set. */
class RecordingProvider implements LlmProvider {
  readonly name = 'self-hosted';
  readonly supportsStreaming = false;
  readonly supportsTools = false;
  readonly supportsEmbeddings = false;
  readonly receivedKeys: string[] = [];
  failure?: Error;

  async complete(_request: LlmRequest, { apiKey }: ProviderInvokeContext): Promise<LlmResponse> {
    this.receivedKeys.push(apiKey);
    if (this.failure) throw this.failure;
    return { text: 'pong', finishReason: 'stop', usage: { promptTokens: 1, completionTokens: 1, costUsd: 0 }, latencyMs: 1 };
  }

  async embed(): Promise<number[]> {
    return [];
  }
}

describe('AiCredentialService', () => {
  let kms: EnvKmsClient;
  let credentialRepo: InMemoryCredentialRepository;
  let routingRepo: InMemoryRoutingRepository;
  let dekRepo: InMemoryDekRepository;
  let provider: RecordingProvider;

  beforeEach(() => {
    kms = newKms();
    credentialRepo = new InMemoryCredentialRepository();
    routingRepo = new InMemoryRoutingRepository();
    dekRepo = new InMemoryDekRepository();
    provider = new RecordingProvider();
  });

  /** An API process of its own: it shares the database and the KEK, and nothing it holds in memory. */
  async function startProcess(processKms = kms) {
    vi.resetModules();
    const { AiCredentialService } = await import('./ai-credential.service');
    const registry = new LlmProviderRegistry();
    registry.register(provider);
    const service = new AiCredentialService(credentialRepo, routingRepo, dekRepo, processKms, registry);
    const router = new LlmRouter(
      registry,
      credentialRepo,
      routingRepo,
      new InMemoryUsageLogRepository(),
      processKms,
      (tenantId) => service.loadWrappedDek(tenantId),
    );
    return { service, router };
  }

  type ApiProcess = Awaited<ReturnType<typeof startProcess>>;

  const saveKey = async ({ service }: ApiProcess, plaintextApiKey: string) =>
    (await service.createCredential(TENANT_ID, { provider: 'self-hosted', plaintextApiKey })).id;

  const testKey = ({ service }: ApiProcess, credentialId: string) => service.testCredential(TENANT_ID, credentialId, 'model-1');

  async function completeThroughRouter({ router }: ApiProcess, credentialId: string) {
    await routingRepo.replaceChain(TENANT_ID, FEATURE_KEY, [
      { tenantId: TENANT_ID, featureKey: FEATURE_KEY, priority: 1, credentialId, modelId: 'model-1' },
    ]);
    return router.complete({ tenantId: TENANT_ID, featureKey: FEATURE_KEY, request: { model: '', messages: [] } });
  }

  /** A credential whose key was encrypted with a data encryption key that is not the tenant's stored one. */
  async function saveKeyUnderAnotherDek(): Promise<string> {
    const cipher = await openCipher(kms, (await kms.generateDek()).wrappedDek);
    const { id } = await credentialRepo.upsert({
      id: '',
      tenantId: TENANT_ID,
      provider: 'self-hosted',
      apiKeyCiphertext: cipher.encrypt('sk-old'),
      isByok: false,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return id;
  }

  it.each([
    { path: 'test route', read: testKey },
    { path: 'router', read: completeThroughRouter },
  ])('#295 TC1 a new process reads a saved provider key: $path', async ({ read }) => {
    const credentialId = await saveKey(await startProcess(), 'sk-first');

    await read(await startProcess(), credentialId);

    expect(provider.receivedKeys).toEqual(['sk-first']);
  });

  it('#295 TC2 two processes that save at the same time use one data key', async () => {
    const generateDek = vi.spyOn(kms, 'generateDek');
    const apiProcesses = [await startProcess(), await startProcess()];

    const credentialIds = await Promise.all(apiProcesses.map((api, index) => saveKey(api, `sk-${index}`)));

    expect(generateDek).toHaveBeenCalledTimes(2); // both found no stored key, so the saves did race
    for (const api of apiProcesses) {
      for (const credentialId of credentialIds) expect(await testKey(api, credentialId)).toMatchObject({ ok: true });
    }
    expect(provider.receivedKeys).toEqual(['sk-0', 'sk-1', 'sk-0', 'sk-1']);
  });

  it('#295 TC3 a provider key that cannot be opened asks to be entered again', async () => {
    const api = await startProcess();
    const credentialId = await saveKeyUnderAnotherDek();

    expect(await testKey(api, credentialId)).toEqual(KEY_UNREADABLE); // the tenant has no data encryption key
    await saveKey(api, 'sk-new');
    expect(await testKey(api, credentialId)).toEqual(KEY_UNREADABLE); // the tenant has another one

    expect(provider.receivedKeys).toEqual([]);
  });

  it('#295 TC4 a rotated provider key can be read', async () => {
    const api = await startProcess();
    const credentialId = await saveKeyUnderAnotherDek();

    await api.service.rotateCredential(TENANT_ID, credentialId, 'sk-rotated');

    expect(await testKey(await startProcess(), credentialId)).toMatchObject({ ok: true });
    expect(provider.receivedKeys).toEqual(['sk-rotated']);
  });

  it('#295 TC5 reading stores no data key', async () => {
    const api = await startProcess();
    const credentialId = await saveKeyUnderAnotherDek();

    await testKey(api, credentialId);
    await expect(completeThroughRouter(api, credentialId)).rejects.toMatchObject({ code: 'AI_CREDENTIAL_UNREADABLE' });

    expect(dekRepo.stored.size).toBe(0);
  });

  it('#295 a data encryption key that the KEK cannot open is an error, and it stays stored', async () => {
    const credentialId = await saveKey(await startProcess(), 'sk-first');
    const storedDek = dekRepo.stored.get(TENANT_ID);
    const withOtherKek = await startProcess(newKms());

    await expect(testKey(withOtherKek, credentialId)).rejects.toThrow();
    await expect(withOtherKek.service.rotateCredential(TENANT_ID, credentialId, 'sk-new')).rejects.toThrow();

    expect(provider.receivedKeys).toEqual([]);
    expect(dekRepo.stored.get(TENANT_ID)).toBe(storedDek);
  });

  it('#295 a refused test answers with the status, without the text of the provider', async () => {
    const api = await startProcess();
    const credentialId = await saveKey(api, 'sk-first');
    // The class as the process loaded it: `startProcess` loads every module again.
    const { LlmProviderError } = await import('@aiopsxpert/ai');
    provider.failure = new LlmProviderError('Wrong key: sk-first', 'self-hosted', 401, false);

    expect(await testKey(api, credentialId)).toEqual({
      ok: false,
      error: 'The test call to self-hosted failed with status 401.',
    });
  });

  it('#295 a failed test call answers without the text of the error', async () => {
    const api = await startProcess();
    const credentialId = await saveKey(api, 'sk-first');
    provider.failure = new TypeError('"Bearer sk-first" is an invalid header value');

    expect(await testKey(api, credentialId)).toEqual({ ok: false, error: 'The test call to self-hosted failed.' });
  });
});

function newKms(): EnvKmsClient {
  return new EnvKmsClient(randomBytes(32).toString('base64'));
}
