import { RoleType } from '@aiopsxpert/domain';
import { IamPrincipal } from './principal';

export * from './principal';
export * from './verifier';
export * from './site-scope';

export function hasPermission(principal: IamPrincipal, permission: string): boolean {
  return principal.permissions.includes(permission);
}

export function hasMenuAccess(principal: IamPrincipal, menuKey: string): boolean {
  return principal.menuPermissions.includes(menuKey);
}

export function hasRoleType(principal: IamPrincipal, roleType: RoleType): boolean {
  return principal.roleTypes.includes(roleType);
}

export function hasAssetCategoryAccess(principal: IamPrincipal, assetCategoryId: string): boolean {
  if (principal.assetCategoryIds.length === 0) return true;
  return principal.assetCategoryIds.includes(assetCategoryId);
}

export function hasSiteAccess(principal: IamPrincipal, siteId: string): boolean {
  if (principal.siteIds.length === 0) return true;
  return principal.siteIds.includes(siteId);
}
