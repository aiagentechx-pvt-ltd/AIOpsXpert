import { RoleType, User, UserRole } from '@aiopsxpert/domain';

/**
 * Links IAM identities to MMS workforce users.
 *
 * Assignment picks from MMS workforce users, while every read path (assigned
 * tasks, notifications, device tokens) keys on the IAM user id from the JWT.
 * A workforce user is therefore keyed by the IAM user id. This decides which
 * IAM users are assignable and with which default MMS role. It is only used to
 * create a missing record: once there is one, MMS owns the role and the skills.
 *
 * Rule:
 *   executor          -> Mechanic   (does the hands-on work)
 *   planner           -> Supervisor (owns supervisor-role checklist steps)
 *   anything else     -> not assignable (raisers, approvers, viewers, vendors)
 * Approver alone is deliberately not enough: finance approvers must not become
 * eligible for supervisor tasks.
 */
export interface IamWorkforceIdentity {
  tenantId: string;
  userId: string;
  displayName?: string;
  roleTypes: readonly RoleType[];
  /** An empty list means every site, as in `User.siteIds`. */
  siteIds: readonly string[];
}

const DEFAULT_NAME = 'Technician';

export function deriveWorkforceRole(roleTypes: readonly RoleType[]): UserRole | null {
  if (roleTypes.includes(RoleType.Executor)) return UserRole.Mechanic;
  if (roleTypes.includes(RoleType.Planner)) return UserRole.Supervisor;
  return null;
}

/** The workforce user to create for this identity, or null if not assignable. */
export function buildWorkforceUserFromIdentity(identity: IamWorkforceIdentity): User | null {
  if (!identity.tenantId || !identity.userId) return null;
  const role = deriveWorkforceRole(identity.roleTypes);
  if (!role) return null;

  return {
    id: identity.userId,
    tenantId: identity.tenantId,
    name: identity.displayName?.trim() || DEFAULT_NAME,
    role,
    skills: [],
    skillLevel: 1,
    siteIds: [...identity.siteIds],
  };
}
