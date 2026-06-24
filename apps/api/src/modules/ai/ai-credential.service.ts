/**
 * Tenant-scoped CRUD for LLM credentials and routing.
 *
 * Owns the lifecycle of:
 *   - The wrapped DEK per tenant (lazily generated on first credential save).
 *   - Encryption of the plaintext API key before storing.
 *   - The "test credential" call — a 1-token completion that validates the key works
 *     and returns latency + cost so the UI can show a green / red status.
 *
 * The plaintext API key only exists in memory during create / rotate / test paths;
 * never returned to the caller, never logged.
 */

import { Inject, Injectable } from '@nestjs/common';
import {
  AiCredentialNotFoundError,
  AiFeatureKey,
  AiProviderName,
  TENANT_AI_CREDENTIAL_REPOSITORY,
  TENANT_AI_ROUTING_REPOSITORY,
  TenantAiCredential,
  TenantAiCredentialRepository,
  TenantAiFeatureRouting,
  TenantAiRoutingRepository,
} from '@aiopsxpert/domain';
import {
  EnvelopeCipher,
  KmsClient,
  LlmProviderRegistry,
  assertSafeEndpointUrl,
  openCipher,
} from '@aiopsxpert/ai';
import { KMS_CLIENT, LLM_PROVIDER_REGISTRY } from './ai.tokens';

/** In-memory cache of wrapped DEKs per tenant. Cleared on process restart. */
const wrappedDekCache = new Map<string, Buffer>();

export interface CreateCredentialInput {
  provider: AiProviderName;
  accountLabel?: string;
  plaintextApiKey: string;
  endpointUrl?: string;
  organizationId?: string;
  isByok?: boolean;
  costCapMonthly?: number;
}

export interface TestCredentialResult {
  ok: boolean;
  latencyMs?: number;
  costUsd?: number;
  error?: string;
}

@Injectable()
export class AiCredentialService {
  constructor(
    @Inject(TENANT_AI_CREDENTIAL_REPOSITORY)
    private readonly credentialRepo: TenantAiCredentialRepository,
    @Inject(TENANT_AI_ROUTING_REPOSITORY)
    private readonly routingRepo: TenantAiRoutingRepository,
    @Inject(KMS_CLIENT)
    private readonly kms: KmsClient,
    @Inject(LLM_PROVIDER_REGISTRY)
    private readonly registry: LlmProviderRegistry,
  ) {}

  /**
   * Return the wrapped DEK for the tenant. Generates one on first call and caches it.
   * In production this is preloaded at tenant creation; here we generate lazily so
   * existing tenants Just Work. The wrapped DEK is safe to cache — it cannot be used
   * without the KEK held by the KMS.
   */
  async resolveWrappedDek(tenantId: string): Promise<Buffer> {
    const cached = wrappedDekCache.get(tenantId);
    if (cached) return cached;
    // Pilot: generate a fresh wrapped DEK per process. Production should persist this
    // on the tenant_config row and load it from there. Marked TODO in
    // [[project-ai-credential-architecture]].
    const { wrappedDek } = await this.kms.generateDek();
    wrappedDekCache.set(tenantId, wrappedDek);
    return wrappedDek;
  }

  async listCredentials(tenantId: string): Promise<Array<Omit<TenantAiCredential, 'apiKeyCiphertext'> & { keyMasked: string }>> {
    const credentials = await this.credentialRepo.listByTenant(tenantId);
    return credentials.map(({ apiKeyCiphertext, ...rest }) => ({
      ...rest,
      keyMasked: '••••••••••••' + apiKeyCiphertext.toString('hex').slice(-4),
    }));
  }

  async createCredential(tenantId: string, input: CreateCredentialInput): Promise<{ id: string }> {
    if (input.endpointUrl) {
      assertSafeEndpointUrl(input.endpointUrl, process.env.NODE_ENV !== 'production');
    }
    const cipher = await this.openCipherForTenant(tenantId);
    const ciphertext = cipher.encrypt(input.plaintextApiKey);

    const saved = await this.credentialRepo.upsert({
      id: '',
      tenantId,
      provider: input.provider,
      accountLabel: input.accountLabel,
      apiKeyCiphertext: ciphertext,
      endpointUrl: input.endpointUrl,
      organizationId: input.organizationId,
      isByok: input.isByok ?? false,
      isActive: true,
      costCapMonthly: input.costCapMonthly,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { id: saved.id };
  }

  async rotateCredential(tenantId: string, credentialId: string, plaintextApiKey: string): Promise<void> {
    const credential = await this.credentialRepo.findById(tenantId, credentialId);
    if (!credential) throw new AiCredentialNotFoundError(credentialId);
    const cipher = await this.openCipherForTenant(tenantId);
    const ciphertext = cipher.encrypt(plaintextApiKey);
    await this.credentialRepo.markRotated(tenantId, credentialId, ciphertext);
  }

  async deleteCredential(tenantId: string, credentialId: string): Promise<void> {
    await this.credentialRepo.delete(tenantId, credentialId);
  }

  /**
   * Fire a 1-token completion to verify a credential is usable. Catches all errors
   * so the UI can show a clean status without exposing provider internals.
   */
  async testCredential(tenantId: string, credentialId: string, modelId: string): Promise<TestCredentialResult> {
    const credential = await this.credentialRepo.findById(tenantId, credentialId);
    if (!credential) return { ok: false, error: 'Credential not found' };

    try {
      const cipher = await this.openCipherForTenant(tenantId);
      const apiKey = cipher.decryptToString(credential.apiKeyCiphertext);
      const provider = this.registry.get(credential.provider);
      const start = Date.now();
      const resp = await provider.complete(
        {
          model: modelId,
          messages: [{ role: 'user', content: 'ping' }],
          maxTokens: 1,
        },
        { apiKey, endpointUrl: credential.endpointUrl, organizationId: credential.organizationId },
      );
      return {
        ok: true,
        latencyMs: Date.now() - start,
        costUsd: resp.usage.costUsd,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async listRouting(tenantId: string): Promise<TenantAiFeatureRouting[]> {
    return this.routingRepo.listByTenant(tenantId);
  }

  async replaceRoutingChain(
    tenantId: string,
    featureKey: AiFeatureKey,
    chain: Array<Omit<TenantAiFeatureRouting, 'tenantId' | 'featureKey'>>,
  ): Promise<void> {
    const rows = chain.map((step) => ({
      tenantId,
      featureKey,
      priority: step.priority,
      credentialId: step.credentialId,
      modelId: step.modelId,
      maxTokens: step.maxTokens,
      temperature: step.temperature,
    }));
    await this.routingRepo.replaceChain(tenantId, featureKey, rows);
  }

  private async openCipherForTenant(tenantId: string): Promise<EnvelopeCipher> {
    const wrappedDek = await this.resolveWrappedDek(tenantId);
    return openCipher(this.kms, wrappedDek);
  }
}
