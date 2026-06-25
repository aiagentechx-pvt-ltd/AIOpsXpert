import { RoleType } from '@aiopsxpert/domain';

export interface IamPrincipal {
  userId: string;
  tenantId: string;
  roleTypes: RoleType[];
  permissions: string[];
  menuPermissions: string[];
  designationId?: string;
  assetCategoryIds: string[];
  siteIds: string[];
  theme?: { primaryColor?: string; secondaryColor?: string; logoUrl?: string };
  locale?: string;
  timezone?: string;
}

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
