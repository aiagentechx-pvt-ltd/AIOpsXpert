/**
 * Tenant-scoped CRUD for LLM credentials and routing.
 *
 * Owns the lifecycle of:
 *   - The wrapped DEK per tenant: generated on the first credential save and kept in the database.
 *   - Encryption of the plaintext API key before storing.
 *   - The "test credential" call — a 1-token completion that validates the key works
 *     and returns latency + cost so the UI can show a green / red status.
 *
 * The plaintext API key only exists in memory during create / rotate / test paths;
 * never returned to the caller, never logged.
 */

import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AiCredentialNotFoundError,
  AiFeatureKey,
  AiProviderName,
  TENANT_AI_CREDENTIAL_REPOSITORY,
  TENANT_AI_ROUTING_REPOSITORY,
  TENANT_DEK_REPOSITORY,
  TenantAiCredential,
  TenantAiCredentialRepository,
  TenantAiFeatureRouting,
  TenantAiRoutingRepository,
  TenantDekRepository,
} from '@aiopsxpert/domain';
import {
  EnvelopeCipher,
  KmsClient,
  LlmProviderError,
  LlmProviderRegistry,
  assertSafeEndpointUrl,
  openCipher,
} from '@aiopsxpert/ai';
import { KMS_CLIENT, LLM_PROVIDER_REGISTRY } from './ai.tokens';

const KEY_UNREADABLE = 'This key cannot be read. Enter it again.';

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
  private readonly logger = new Logger(AiCredentialService.name);

  constructor(
    @Inject(TENANT_AI_CREDENTIAL_REPOSITORY)
    private readonly credentialRepo: TenantAiCredentialRepository,
    @Inject(TENANT_AI_ROUTING_REPOSITORY)
    private readonly routingRepo: TenantAiRoutingRepository,
    @Inject(TENANT_DEK_REPOSITORY)
    private readonly dekRepo: TenantDekRepository,
    @Inject(KMS_CLIENT)
    private readonly kms: KmsClient,
    @Inject(LLM_PROVIDER_REGISTRY)
    private readonly registry: LlmProviderRegistry,
  ) {}

  /** The tenant's stored DEK, for reading. Never creates one: a new DEK could not open a saved key. */
  async loadWrappedDek(tenantId: string): Promise<Buffer> {
    const wrappedDek = await this.dekRepo.find(tenantId);
    if (!wrappedDek) throw new Error(`Tenant ${tenantId} has no data encryption key`);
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
    const cipher = await this.openCipherForSaving(tenantId);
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
    const cipher = await this.openCipherForSaving(tenantId);
    const ciphertext = cipher.encrypt(plaintextApiKey);
    await this.credentialRepo.markRotated(tenantId, credentialId, ciphertext);
  }

  async deleteCredential(tenantId: string, credentialId: string): Promise<void> {
    await this.credentialRepo.delete(tenantId, credentialId);
  }

  /**
   * Fire a 1-token completion to verify a credential is usable. A failed call becomes a short text of
   * our own, because the provider's text or the error can repeat the key.
   */
  async testCredential(tenantId: string, credentialId: string, modelId: string): Promise<TestCredentialResult> {
    const credential = await this.credentialRepo.findById(tenantId, credentialId);
    if (!credential) return { ok: false, error: 'Credential not found' };

    const apiKey = await this.openApiKey(credential);
    if (!apiKey) return { ok: false, error: KEY_UNREADABLE };

    try {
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
      const statusText = err instanceof LlmProviderError ? ` with status ${err.status}` : '';
      const error = `The test call to ${credential.provider} failed${statusText}.`;
      const errorName = err instanceof Error ? err.name : typeof err;
      this.logger.warn(`AI credential ${credentialId} of tenant ${tenantId}: ${error} (${errorName})`);
      return { ok: false, error };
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

  /** Null when the API key was not encrypted with the tenant's stored DEK, so only entering it again helps. */
  private async openApiKey({ id, tenantId, apiKeyCiphertext }: TenantAiCredential): Promise<string | null> {
    const wrappedDek = await this.dekRepo.find(tenantId);
    if (!wrappedDek) {
      this.logger.warn(`AI credential ${id} cannot be read: tenant ${tenantId} has no data encryption key`);
      return null;
    }

    const cipher = await openCipher(this.kms, wrappedDek);
    try {
      return cipher.decryptToString(apiKeyCiphertext);
    } catch {
      this.logger.warn(`AI credential ${id} of tenant ${tenantId} cannot be read with the stored data encryption key`);
      return null;
    }
  }

  private async openCipherForSaving(tenantId: string): Promise<EnvelopeCipher> {
    const wrappedDek = (await this.dekRepo.find(tenantId)) ?? (await this.createWrappedDek(tenantId));
    return openCipher(this.kms, wrappedDek);
  }

  private async createWrappedDek(tenantId: string): Promise<Buffer> {
    const { wrappedDek } = await this.kms.generateDek();
    // Another process may have stored its DEK first, so only the returned one is safe to encrypt with.
    return this.dekRepo.createIfAbsent(tenantId, wrappedDek);
  }
}
