import { describe, expect, it } from 'vitest';
import { RoleType, UserRole } from '@aiopsxpert/domain';
import { buildWorkforceUserFromIdentity } from './workforce-identity';

/**
 * Regression: MMS workforce users had random ids with no link to the IAM user,
 * while every read path (assigned tasks, notifications, device token) keys on
 * the JWT's IAM user id. Assignment therefore had nobody to pick, and even
 * once users existed, mechanics could never see their tasks.
 *
 * A workforce user is now derived from the IAM identity, keyed by the IAM id.
 */
describe('buildWorkforceUserFromIdentity', () => {
  const identity = {
    tenantId: 'tenant-1',
    userId: 'iam-user-1',
    displayName: 'QA Mechanic',
    roleTypes: [RoleType.Executor],
    siteIds: ['site-a', 'site-b'],
  };

  it('keys the workforce user by the IAM user id and tenant, with the sites of the token', () => {
    expect(buildWorkforceUserFromIdentity(identity)).toEqual({
      id: 'iam-user-1',
      tenantId: 'tenant-1',
      name: 'QA Mechanic',
      role: UserRole.Mechanic,
      skills: [],
      skillLevel: 1,
      siteIds: ['site-a', 'site-b'],
    });
  });

  it('makes executors mechanics, even when they also plan', () => {
    expect(buildWorkforceUserFromIdentity({ ...identity, roleTypes: [RoleType.Planner, RoleType.Executor] })?.role).toBe(
      UserRole.Mechanic,
    );
  });

  it('makes planners supervisors', () => {
    expect(buildWorkforceUserFromIdentity({ ...identity, roleTypes: [RoleType.Planner, RoleType.Viewer] })?.role).toBe(
      UserRole.Supervisor,
    );
  });

  it.each([[[RoleType.Raiser]], [[RoleType.Approver]], [[RoleType.Viewer, RoleType.Approver]], [[RoleType.External]], [[]]])(
    'does not make %j assignable',
    (roleTypes) => {
      expect(buildWorkforceUserFromIdentity({ ...identity, roleTypes })).toBeNull();
    },
  );

  it('falls back to a neutral name when the token carries none', () => {
    expect(buildWorkforceUserFromIdentity({ ...identity, displayName: '  ' })?.name).toBe('Technician');
  });

  it('needs both a tenant and a user id', () => {
    expect(buildWorkforceUserFromIdentity({ ...identity, userId: '' })).toBeNull();
    expect(buildWorkforceUserFromIdentity({ ...identity, tenantId: '' })).toBeNull();
  });
});
