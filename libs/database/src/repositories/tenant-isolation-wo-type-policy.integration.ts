import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { WorkOrderType, WorkOrderTypePolicy } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { TypeOrmWoTypePolicyRepository } from './typeorm-wo-type-policy.repository';
import { WoTypePolicyEntity } from '../entities/wo-type-policy.entity';

describe('Tenant Isolation Integration (Work-order type policies)', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();

  let policyRepo: TypeOrmWoTypePolicyRepository;

  // Built as a literal: libs/database must not import getDefaultPolicy from libs/workflow.
  function policyFor(tenantId: string, workOrderType: WorkOrderType): WorkOrderTypePolicy {
    return {
      id: uuidv4(),
      tenantId,
      workOrderType,
      allowDraftStatus: false,
      requiresApproval: true,
      allowSelfAccept: false,
      slaUrgencyMultiplier: 1,
      autoEscalate: false,
      autoCloseDowntime: false,
      requiresCompletionPhoto: false,
      requiresBreakdownReason: false,
      isActive: true,
    };
  }

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    policyRepo = new TypeOrmWoTypePolicyRepository(AppDataSource.getRepository(WoTypePolicyEntity));

    await policyRepo.upsert(policyFor(TENANT_A, WorkOrderType.Maintenance));
    await policyRepo.upsert(policyFor(TENANT_A, WorkOrderType.Breakdown));
    await policyRepo.upsert(policyFor(TENANT_B, WorkOrderType.Maintenance));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(WoTypePolicyEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(WoTypePolicyEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it('#11 TC3 tenant A never sees tenant B\'s work-order type policies', async () => {
    const allForA = await policyRepo.findAllByTenant(TENANT_A);
    const maintenanceForA = await policyRepo.findByTenantAndType(TENANT_A, WorkOrderType.Maintenance);

    expect(allForA).toHaveLength(2);
    expect(allForA.every((policy) => policy.tenantId === TENANT_A)).toBe(true);
    expect(maintenanceForA?.tenantId).toBe(TENANT_A);
  });

  it('#11 TC4 a tenant cannot store two policies for the same work-order type', async () => {
    await expect(policyRepo.upsert(policyFor(TENANT_A, WorkOrderType.Maintenance))).rejects.toThrow(
      /UQ_wo_type_policy_tenant_type/,
    );

    // The constraint is per tenant: tenant B's maintenance policy, stored while A has one, is still there.
    const maintenanceForB = await policyRepo.findByTenantAndType(TENANT_B, WorkOrderType.Maintenance);
    expect(maintenanceForB?.tenantId).toBe(TENANT_B);
  });
});
