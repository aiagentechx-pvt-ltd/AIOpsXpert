import { RoleType } from './interfaces';

/**
 * Request-scoped context containing tenant and user information.
 * Extracted by middleware from headers or JWT claims.
 */
export class TenantContext {
  constructor(
    public readonly tenantId: string,
    public readonly userId?: string,
    public readonly roleTypes: RoleType[] = [],
    public readonly permissions: string[] = [],
    public readonly menuPermissions: string[] = [],
    public readonly designationId?: string,
    public readonly assetCategoryIds: string[] = [],
    public readonly siteIds: string[] = [],
    public readonly requestId?: string,
    public readonly correlationId?: string,
    public readonly traceId?: string,
    public readonly locale?: string,
    public readonly timezone?: string,
    /** User's display name from IAM (JWT `fullName`); used to name workforce records. */
    public readonly displayName?: string
  ) {}

  /**
   * Immutable check for tenant isolation.
   * Throws if tenantId is missing.
   */
  public static create(params: {
    tenantId: string;
    userId?: string;
    roleTypes?: RoleType[];
    permissions?: string[];
    menuPermissions?: string[];
    designationId?: string;
    assetCategoryIds?: string[];
    siteIds?: string[];
    requestId?: string;
    correlationId?: string;
    traceId?: string;
    locale?: string;
    timezone?: string;
    displayName?: string;
  }): TenantContext {
    if (!params.tenantId) {
      throw new Error('Tenant ID is required for TenantContext');
    }
    return new TenantContext(
      params.tenantId,
      params.userId,
      params.roleTypes ?? [],
      params.permissions ?? [],
      params.menuPermissions ?? [],
      params.designationId,
      params.assetCategoryIds ?? [],
      params.siteIds ?? [],
      params.requestId,
      params.correlationId,
      params.traceId,
      params.locale,
      params.timezone,
      params.displayName
    );
  }
}
