import { RoleType } from '@aiopsxpert/domain';
export * from './verifier';

// =============================================================================
// IAM CONSUMER — MMS does NOT define permissions or role-to-permission mappings.
//
// Architecture boundary:
//   - IAM owns: users, roles, permissions, screen access, menu_permissions, theme
//   - MMS owns: layout rendering (based on IAM claims), business-logic assignment rules
//
// This module parses IAM JWT claims and exposes them for:
//   1. Layout rendering — show/hide UI sections based on IAM-provided permissions
//   2. API guard checks — reject requests if IAM token lacks required permission
//   3. Business logic context — pass role types to assignment engine
// =============================================================================

/**
 * Parsed representation of IAM JWT claims relevant to MMS.
 * ALL fields come from the centralized IAM system — MMS never creates or modifies these.
 */
export interface IamPrincipal {
  userId: string;
  tenantId: string;
  /** Functional role types granted by IAM (raiser, executor, approver, planner, viewer, external) */
  roleTypes: RoleType[];
  /** Flat list of permissions from IAM (e.g., 'work-order:create', 'task:execute') */
  permissions: string[];
  /** Menu/screen access list from IAM — controls which routes/pages are visible */
  menuPermissions: string[];
  /** Optional designation ID for display purposes (mapped to MMS Designation master data) */
  designationId?: string;
  /** Asset category scope from IAM — which categories this user can access (empty = all) */
  assetCategoryIds: string[];
  /** Site scope from IAM — which sites this user can access (empty = all) */
  siteIds: string[];
  /** Theme/branding from IAM tenant config */
  theme?: { primaryColor?: string; secondaryColor?: string; logoUrl?: string };
  /** User's preferred locale from IAM */
  locale?: string;
  /** User's timezone from IAM */
  timezone?: string;
}

/**
 * Parse IAM JWT claims into an IamPrincipal.
 * This is the ONLY place MMS reads auth data — everything comes from the token.
 */
export function parseIamToken(claims: Record<string, unknown>): IamPrincipal {
  return {
    userId: claims['user_id'] as string,
    tenantId: claims['tenant_id'] as string,
    roleTypes: (claims['role_types'] as RoleType[]) ?? [],
    permissions: (claims['permissions'] as string[]) ?? [],
    menuPermissions: (claims['menu_permissions'] as string[]) ?? [],
    designationId: claims['designation_id'] as string | undefined,
    assetCategoryIds: (claims['asset_category_ids'] as string[]) ?? [],
    siteIds: (claims['site_ids'] as string[]) ?? [],
    theme: claims['theme'] as IamPrincipal['theme'],
    locale: claims['locale'] as string | undefined,
    timezone: claims['timezone'] as string | undefined,
  };
}

/**
 * Check if the IAM principal has a specific permission.
 * Permissions are defined and managed entirely by IAM — MMS only checks them.
 */
export function hasPermission(principal: IamPrincipal, permission: string): boolean {
  return principal.permissions.includes(permission);
}

/**
 * Check if the IAM principal has access to a specific menu/screen.
 * Menu permissions control which pages/routes the user can see in the UI.
 */
export function hasMenuAccess(principal: IamPrincipal, menuKey: string): boolean {
  return principal.menuPermissions.includes(menuKey);
}

/**
 * Check if the IAM principal has a specific role type.
 * Used by MMS business logic (e.g., assignment engine) to determine
 * if a user can be assigned executor tasks.
 */
export function hasRoleType(principal: IamPrincipal, roleType: RoleType): boolean {
  return principal.roleTypes.includes(roleType);
}

/**
 * Check if the IAM principal has access to a specific asset category.
 * Empty array means access to ALL categories (no restriction).
 */
export function hasAssetCategoryAccess(principal: IamPrincipal, assetCategoryId: string): boolean {
  if (principal.assetCategoryIds.length === 0) return true;
  return principal.assetCategoryIds.includes(assetCategoryId);
}

/**
 * Check if the IAM principal has access to a specific site.
 * Empty array means access to ALL sites (no restriction).
 */
export function hasSiteAccess(principal: IamPrincipal, siteId: string): boolean {
  if (principal.siteIds.length === 0) return true;
  return principal.siteIds.includes(siteId);
}

