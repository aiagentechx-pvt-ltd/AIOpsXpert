import { describe, expect, it, vi } from 'vitest';
import { RoleType, TenantContext, UserRole } from '@aiopsxpert/domain';
import { WorkforceProvisioningService } from './workforce-provisioning.service';

/**
 * Authenticated IAM users who can be assigned work get a workforce record
 * keyed by their IAM user id, so assignment can pick them and they can see the
 * tasks and notifications addressed to them.
 */
const ctx = (overrides: Partial<Record<string, unknown>> = {}) =>
  TenantContext.create({
    tenantId: 'tenant-1',
    userId: 'iam-user-1',
    displayName: 'QA Mechanic',
    roleTypes: [RoleType.Executor],
    ...overrides,
  } as any);

function repo(existing: unknown = null) {
  return {
    findUserById: vi.fn(async () => existing),
    saveUser: vi.fn(async (u: unknown) => u),
  };
}

describe('WorkforceProvisioningService.ensureFromContext', () => {
  it('creates a missing workforce user keyed by the IAM id', async () => {
    const r = repo();
    await new WorkforceProvisioningService(r as any).ensureFromContext(ctx());

    expect(r.findUserById).toHaveBeenCalledWith('tenant-1', 'iam-user-1');
    expect(r.saveUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'iam-user-1', tenantId: 'tenant-1', role: UserRole.Mechanic }),
    );
  });

  it('never overwrites an existing workforce user (MMS owns role and skills)', async () => {
    const r = repo({ id: 'iam-user-1', role: UserRole.Electrician });
    await new WorkforceProvisioningService(r as any).ensureFromContext(ctx());

    expect(r.saveUser).not.toHaveBeenCalled();
  });

  it('checks each user once per process, not on every request', async () => {
    const r = repo();
    const service = new WorkforceProvisioningService(r as any);
    await service.ensureFromContext(ctx());
    await service.ensureFromContext(ctx());

    expect(r.findUserById).toHaveBeenCalledTimes(1);
  });

  it('ignores users who cannot be assigned work and anonymous contexts', async () => {
    const r = repo();
    const service = new WorkforceProvisioningService(r as any);
    await service.ensureFromContext(ctx({ roleTypes: [RoleType.Raiser] }));
    await service.ensureFromContext(ctx({ userId: undefined }));

    expect(r.saveUser).not.toHaveBeenCalled();
  });

  it('never fails the request when the database errors, and retries later', async () => {
    const r = repo();
    r.findUserById.mockRejectedValueOnce(new Error('db down'));
    const service = new WorkforceProvisioningService(r as any);

    await expect(service.ensureFromContext(ctx())).resolves.toBeUndefined();
    await service.ensureFromContext(ctx());

    expect(r.saveUser).toHaveBeenCalledTimes(1);
  });
});
