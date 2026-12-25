import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate as isUuid } from 'uuid';
import { describe, expect, it } from 'vitest';
import {
  ApiKeyRepository,
  ApiKeyScope,
  TenantConfigRepository,
  TenantContext,
  WorkOrderType,
  WorkOrderTypePolicy,
  WoTypePolicyRepository
} from '@aiopsxpert/domain';
import { UpdateWoTypePolicyDto } from '@aiopsxpert/api-contracts';
import { getDefaultPolicy } from '@aiopsxpert/workflow';
import { SettingsService } from './settings.service';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
const BREAKDOWN_POLICY_ID = '3f0c8a52-6a0e-4b53-9f1c-0d7f6f1b2a11';
const PREDICTIVE_POLICY_ID = '8d1e4c77-2b9a-4f06-8a35-5c2e9b7d4e22';

/** Refuses what the wo_type_policy table refuses: a non-uuid id, and a second row for a tenant and type, even a deleted one. */
class InMemoryWoTypePolicyRepository implements WoTypePolicyRepository {
  private readonly policiesById = new Map<string, WorkOrderTypePolicy>();
  private readonly deletedIds = new Set<string>();

  constructor(policies: WorkOrderTypePolicy[]) {
    policies.forEach((policy) => this.policiesById.set(policy.id, policy));
  }

  async findAllByTenant(tenantId: string): Promise<WorkOrderTypePolicy[]> {
    return [...this.policiesById.values()].filter(
      (policy) => policy.tenantId === tenantId && !this.deletedIds.has(policy.id)
    );
  }

  async findByTenantAndType(tenantId: string, type: WorkOrderType): Promise<WorkOrderTypePolicy | null> {
    const policies = await this.findAllByTenant(tenantId);
    return policies.find((policy) => policy.workOrderType === type) ?? null;
  }

  async upsert(policy: WorkOrderTypePolicy): Promise<WorkOrderTypePolicy> {
    if (!isUuid(policy.id)) throw new Error(`invalid input syntax for type uuid: "${policy.id}"`);
    const isTypeTaken = [...this.policiesById.values()].some(
      (stored) =>
        stored.id !== policy.id &&
        stored.tenantId === policy.tenantId &&
        stored.workOrderType === policy.workOrderType
    );
    if (isTypeTaken) throw new Error(`UQ_wo_type_policy_tenant_type: ${policy.tenantId}, ${policy.workOrderType}`);

    this.policiesById.set(policy.id, policy);
    return policy;
  }

  async delete(_tenantId: string, id: string): Promise<void> {
    this.deletedIds.add(id);
  }
}

// createApiKey only calls create, and no test here reads the tenant config.
const apiKeyRepo = { create: async (apiKey) => apiKey } as ApiKeyRepository;
const tenantConfigRepo = {} as TenantConfigRepository;

function serviceFor(tenantId: string, policyRepo: WoTypePolicyRepository): SettingsService {
  return new SettingsService(policyRepo, apiKeyRepo, tenantConfigRepo, TenantContext.create({ tenantId }));
}

function defaultPolicyFor(tenantId: string, id: string, type: WorkOrderType): WorkOrderTypePolicy {
  return { ...getDefaultPolicy(type), id, tenantId, isActive: true };
}

/** Builds the body as the validation pipe does: fields the client left out are present as undefined. */
function patchBody(changes: Partial<UpdateWoTypePolicyDto>): UpdateWoTypePolicyDto {
  return plainToInstance(UpdateWoTypePolicyDto, changes);
}

describe('SettingsService', () => {
  it('#32 TC1 a first change to a policy is stored and keeps the other defaults', async () => {
    const service = serviceFor(TENANT_A, new InMemoryWoTypePolicyRepository([]));

    const saved = await service.updateWoTypePolicy(WorkOrderType.Breakdown, patchBody({ allowSelfAccept: false }));

    expect(await service.getPolicyByType(WorkOrderType.Breakdown)).toEqual({
      ...defaultPolicyFor(TENANT_A, saved.id, WorkOrderType.Breakdown),
      allowSelfAccept: false
    });
  });

  it('#32 TC1 a later change to a policy keeps its id and its earlier changes', async () => {
    const service = serviceFor(TENANT_A, new InMemoryWoTypePolicyRepository([]));
    const first = await service.updateWoTypePolicy(WorkOrderType.Breakdown, patchBody({ allowSelfAccept: false }));

    await service.updateWoTypePolicy(WorkOrderType.Breakdown, patchBody({ autoEscalate: false }));

    expect(await service.getPolicyByType(WorkOrderType.Breakdown)).toEqual({
      ...first,
      autoEscalate: false
    });
  });

  it('#32 TC2 resetting returns every stored policy to its defaults', async () => {
    const breakdownDefaults = defaultPolicyFor(TENANT_A, BREAKDOWN_POLICY_ID, WorkOrderType.Breakdown);
    const predictiveDefaults = defaultPolicyFor(TENANT_A, PREDICTIVE_POLICY_ID, WorkOrderType.Predictive);
    const policyRepo = new InMemoryWoTypePolicyRepository([
      { ...breakdownDefaults, requiresCompletionPhoto: false, slaUrgencyMultiplier: 5 },
      { ...predictiveDefaults, autoEscalate: false }
    ]);
    const service = serviceFor(TENANT_A, policyRepo);

    await service.resetWoTypePolicies();

    expect(await policyRepo.findAllByTenant(TENANT_A)).toEqual([breakdownDefaults, predictiveDefaults]);
  });

  it('#32 TC3 every new policy and API key gets a plain uuid id', async () => {
    const service = serviceFor(TENANT_A, new InMemoryWoTypePolicyRepository([]));

    const patched = await service.updateWoTypePolicy(WorkOrderType.Breakdown, patchBody({ autoEscalate: false }));
    const posted = await service.savePolicy({ workOrderType: WorkOrderType.Qco, autoEscalate: true });
    const { record: apiKey } = await service.createApiKey('Line 3 gateway', ApiKeyScope.ReadOnly, 'user-admin');

    expect([patched.id, posted.id, apiKey.id].filter((id) => !isUuid(id))).toEqual([]);
  });

  it('#32 TC4 another tenant cannot patch tenant A\'s policy', async () => {
    const policyOfA = defaultPolicyFor(TENANT_A, BREAKDOWN_POLICY_ID, WorkOrderType.Breakdown);
    const policyRepo = new InMemoryWoTypePolicyRepository([policyOfA]);
    const bodyNamingTenantA = { id: BREAKDOWN_POLICY_ID, tenantId: TENANT_A, autoEscalate: false };

    const saved = await serviceFor(TENANT_B, policyRepo).updateWoTypePolicy(WorkOrderType.Breakdown, bodyNamingTenantA);

    expect(saved).toMatchObject({ tenantId: TENANT_B, autoEscalate: false });
    expect(saved.id).not.toBe(BREAKDOWN_POLICY_ID);
    expect(await policyRepo.findAllByTenant(TENANT_A)).toEqual([policyOfA]);
  });
});
