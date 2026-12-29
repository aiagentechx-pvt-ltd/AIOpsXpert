import { describe, expect, it, vi } from 'vitest';
import { RoleType, TenantContext, User, UserRole, WorkforceRepository } from '@aiopsxpert/domain';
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
    saveUser: vi.fn(async (user: User) => user),
  };
}

function serviceWith(workforceRepo: ReturnType<typeof repo>): WorkforceProvisioningService {
  return new WorkforceProvisioningService(workforceRepo as unknown as WorkforceRepository);
}

/** A record that differs from the token in every field that MMS owns. */
function electricianAt(siteIds: string[]): User {
  return {
    id: 'iam-user-1',
    tenantId: 'tenant-1',
    name: 'Name in MMS',
    role: UserRole.Electrician,
    skills: ['hydraulics'],
    skillLevel: 3,
    deviceToken: 'device-1',
    siteIds,
  };
}

describe('WorkforceProvisioningService.ensureFromContext', () => {
  it('creates a missing workforce user keyed by the IAM id', async () => {
    const r = repo();
    await serviceWith(r).ensureFromContext(ctx());

    expect(r.findUserById).toHaveBeenCalledWith('tenant-1', 'iam-user-1');
    expect(r.saveUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'iam-user-1', tenantId: 'tenant-1', role: UserRole.Mechanic }),
    );
  });

  it('leaves an existing workforce user as it is while the sites are the same', async () => {
    const r = repo({ id: 'iam-user-1', role: UserRole.Electrician });
    await serviceWith(r).ensureFromContext(ctx());

    expect(r.saveUser).not.toHaveBeenCalled();
  });

  it('checks each user once per process while their sites stay the same', async () => {
    const r = repo();
    const service = serviceWith(r);
    await service.ensureFromContext(ctx());
    await service.ensureFromContext(ctx());

    expect(r.findUserById).toHaveBeenCalledTimes(1);
  });

  it('ignores users who cannot be assigned work and anonymous contexts', async () => {
    const r = repo();
    const service = serviceWith(r);
    await service.ensureFromContext(ctx({ roleTypes: [RoleType.Raiser] }));
    await service.ensureFromContext(ctx({ userId: undefined }));

    expect(r.saveUser).not.toHaveBeenCalled();
  });

  it('never fails the request when the database errors, and retries later', async () => {
    const r = repo();
    r.findUserById.mockRejectedValueOnce(new Error('db down'));
    const service = serviceWith(r);

    await expect(service.ensureFromContext(ctx())).resolves.toBeUndefined();
    await service.ensureFromContext(ctx());

    expect(r.saveUser).toHaveBeenCalledTimes(1);
  });

  it('#370 TC1 a new record holds the sites of the token', async () => {
    const r = repo();
    await serviceWith(r).ensureFromContext(ctx({ siteIds: ['site-a'] }));

    expect(r.saveUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'iam-user-1', siteIds: ['site-a'] }));
  });

  it('#370 TC2 changed sites replace the stored ones and nothing else', async () => {
    const r = repo(electricianAt(['site-a']));
    await serviceWith(r).ensureFromContext(ctx({ siteIds: ['site-b'] }));

    expect(r.saveUser).toHaveBeenCalledTimes(1);
    // Without a device token, the repository keeps the stored one.
    expect(r.saveUser).toHaveBeenCalledWith({ ...electricianAt(['site-b']), deviceToken: undefined });
  });

  it('#370 TC2 a return to the first sites is stored too', async () => {
    const r = repo();
    const service = serviceWith(r);
    for (const siteId of ['site-a', 'site-b', 'site-a']) {
      await service.ensureFromContext(ctx({ siteIds: [siteId] }));
      r.findUserById.mockResolvedValue(electricianAt([siteId]));
    }

    expect(r.saveUser.mock.calls.map(([user]) => user.siteIds)).toEqual([['site-a'], ['site-b'], ['site-a']]);
  });

  it('#370 TC3 unchanged sites cause no save', async () => {
    const r = repo(electricianAt(['site-a', 'site-b']));
    const service = serviceWith(r);
    await service.ensureFromContext(ctx({ siteIds: ['site-b', 'site-a'] }));
    await service.ensureFromContext(ctx({ siteIds: ['site-a', 'site-b'] }));

    expect(r.saveUser).not.toHaveBeenCalled();
    expect(r.findUserById).toHaveBeenCalledTimes(1);
  });

  it('#370 TC4 a failed save never fails the request', async () => {
    const r = repo(electricianAt(['site-a']));
    r.saveUser.mockRejectedValueOnce(new Error('db down'));
    const service = serviceWith(r);

    await expect(service.ensureFromContext(ctx({ siteIds: ['site-b'] }))).resolves.toBeUndefined();
    await service.ensureFromContext(ctx({ siteIds: ['site-b'] }));

    expect(r.saveUser).toHaveBeenCalledTimes(2);
  });

  it('#370 TC4 sites in a wrong form never fail the request', async () => {
    const service = serviceWith(repo());

    await expect(service.ensureFromContext(ctx({ siteIds: 7 }))).resolves.toBeUndefined();
  });

  it('#370 a user who can no longer be assigned keeps a record with current sites', async () => {
    const r = repo(electricianAt(['site-a']));
    await serviceWith(r).ensureFromContext(ctx({ roleTypes: [RoleType.Viewer], siteIds: ['site-b'] }));

    expect(r.saveUser).toHaveBeenCalledWith(expect.objectContaining({ role: UserRole.Electrician, siteIds: ['site-b'] }));
  });
});
