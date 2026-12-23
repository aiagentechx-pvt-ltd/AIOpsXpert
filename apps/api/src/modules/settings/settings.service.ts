import { Inject, Injectable } from '@nestjs/common';
import {
  WO_TYPE_POLICY_REPOSITORY,
  WorkOrderType,
  WorkOrderTypePolicy,
  WoTypePolicyRepository,
  TenantContext,
  API_KEY_REPOSITORY,
  ApiKeyRepository,
  ApiKey,
  ApiKeyScope,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  resolveCapabilities,
  IndustryType
} from '@aiopsxpert/domain';
import { getDefaultPolicy } from '@aiopsxpert/workflow';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class SettingsService {
  constructor(
    @Inject(WO_TYPE_POLICY_REPOSITORY)
    private readonly policyRepo: WoTypePolicyRepository,
    @Inject(API_KEY_REPOSITORY)
    private readonly apiKeyRepo: ApiKeyRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    private readonly tenantContext: TenantContext
  ) {}

  /**
   * Returns the resolved capability set for the current tenant. Web/mobile
   * menus call this to hide modules the tenant does not have enabled.
   * Falls back to industry defaults if the column hasn't been backfilled yet.
   */
  async getCapabilities(): Promise<{ capabilities: string[] }> {
    const config = await this.tenantConfigRepo.findByTenantId(this.tenantId);
    if (!config) {
      return { capabilities: resolveCapabilities({ industry: IndustryType.General }) };
    }

    const stored = config.capabilities ?? [];
    if (stored.length > 0) {
      return { capabilities: stored };
    }

    const fallback = resolveCapabilities({
      industry: config.industryType,
      country: config.country,
    });
    return { capabilities: fallback };
  }

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async getAllPolicies(): Promise<WorkOrderTypePolicy[]> {
    const dbPolicies = await this.policyRepo.findAllByTenant(this.tenantId);
    
    // Ensure all types have a policy (using defaults if missing)
    const types = [WorkOrderType.Breakdown, WorkOrderType.Maintenance, WorkOrderType.Qco];
    return types.map(type => {
      const existing = dbPolicies.find(p => p.workOrderType === type);
      if (existing) return existing;
      
      return {
        ...getDefaultPolicy(type),
        id: 'default',
        tenantId: this.tenantId,
        isActive: true
      } as WorkOrderTypePolicy;
    });
  }

  async getPolicyByType(type: WorkOrderType): Promise<WorkOrderTypePolicy> {
    const policy = await this.policyRepo.findByTenantAndType(this.tenantId, type);
    if (policy) return policy;

    return {
      ...getDefaultPolicy(type),
      id: 'default',
      tenantId: this.tenantId,
      isActive: true
    } as WorkOrderTypePolicy;
  }

  async savePolicy(policy: Partial<WorkOrderTypePolicy>): Promise<WorkOrderTypePolicy> {
    const existing = policy.workOrderType ? await this.policyRepo.findByTenantAndType(this.tenantId, policy.workOrderType) : null;
    
    const toSave: WorkOrderTypePolicy = {
      ...getDefaultPolicy(policy.workOrderType || WorkOrderType.Maintenance),
      ...existing,
      ...policy,
      id: existing?.id || uuidv4(),
      tenantId: this.tenantId,
      isActive: true
    } as WorkOrderTypePolicy;

    return this.policyRepo.upsert(toSave);
  }

  async updateWoTypePolicy(type: WorkOrderType, updates: Partial<WorkOrderTypePolicy>): Promise<WorkOrderTypePolicy> {
    const existing = await this.getPolicyByType(type);
    // Fields left out of the request arrive as undefined and would erase the values already in force.
    const sentEntries = Object.entries(updates).filter(([, setting]) => setting !== undefined);
    const sentUpdates: Partial<WorkOrderTypePolicy> = Object.fromEntries(sentEntries);

    const toSave: WorkOrderTypePolicy = {
      ...existing,
      ...sentUpdates,
      workOrderType: type,
      tenantId: this.tenantId,
      id: existing.id === 'default' ? uuidv4() : existing.id,
      isActive: true
    } as WorkOrderTypePolicy;

    return this.policyRepo.upsert(toSave);
  }

  /**
   * Overwrites the stored rows instead of replacing them: the table allows one row per tenant and type,
   * and a soft-deleted row still counts. A type with no stored row already uses its default policy.
   */
  async resetWoTypePolicies(): Promise<void> {
    const storedPolicies = await this.policyRepo.findAllByTenant(this.tenantId);

    for (const policy of storedPolicies) {
      await this.policyRepo.upsert({
        ...policy,
        ...getDefaultPolicy(policy.workOrderType),
        isActive: true
      });
    }
  }

  async listApiKeys(): Promise<ApiKey[]> {
    return this.apiKeyRepo.findByTenant(this.tenantId);
  }

  async createApiKey(name: string, scope: ApiKeyScope, userId: string): Promise<{ key: string; record: ApiKey }> {
    const rawKey = crypto.randomBytes(32).toString('hex');
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const prefix = rawKey.substring(0, 8);

    const apiKey: ApiKey = {
      id: uuidv4(),
      tenantId: this.tenantId,
      name,
      keyHash,
      prefix,
      permissions: {},
      scope,
      createdBy: userId,
      createdAt: new Date(),
      isActive: true,
    };

    const record = await this.apiKeyRepo.create(apiKey);
    return { key: rawKey, record };
  }

  async revokeApiKey(id: string): Promise<void> {
    await this.apiKeyRepo.revoke(this.tenantId, id);
  }
}
