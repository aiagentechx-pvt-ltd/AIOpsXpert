import { Designation, DesignationTier, RoleType } from './interfaces';

/**
 * Domain repository interface for tenant-configurable designations (job titles).
 * Designations are seeded from industry templates during onboarding
 * and can be customized freely per tenant.
 */
export interface DesignationRepository {
  create(designation: Designation): Promise<Designation>;
  findByTenant(tenantId: string): Promise<Designation[]>;
  findById(tenantId: string, id: string): Promise<Designation | null>;
  findByCode(tenantId: string, code: string): Promise<Designation | null>;
  findByTier(tenantId: string, tier: DesignationTier): Promise<Designation[]>;
  findByRoleType(tenantId: string, roleType: RoleType): Promise<Designation[]>;
  update(tenantId: string, id: string, updates: Partial<Omit<Designation, 'id' | 'tenantId'>>): Promise<Designation>;
  deactivate(tenantId: string, id: string): Promise<void>;
}
