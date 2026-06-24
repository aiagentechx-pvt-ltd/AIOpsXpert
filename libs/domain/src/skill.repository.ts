import { Skill, UserSkill, AssetCategorySkillRequirement } from './interfaces';

/**
 * Domain repository interface for the tenant-configurable skill catalog,
 * user-skill mappings with proficiency levels, and asset-category skill requirements.
 */
export interface SkillRepository {
  // Skill catalog CRUD
  createSkill(skill: Skill): Promise<Skill>;
  findSkillsByTenant(tenantId: string): Promise<Skill[]>;
  findSkillById(tenantId: string, id: string): Promise<Skill | null>;
  findSkillByCode(tenantId: string, code: string): Promise<Skill | null>;
  updateSkill(tenantId: string, id: string, updates: Partial<Omit<Skill, 'id' | 'tenantId'>>): Promise<Skill>;
  deactivateSkill(tenantId: string, id: string): Promise<void>;

  // User-skill mapping
  assignSkillToUser(userSkill: UserSkill): Promise<UserSkill>;
  findUserSkills(tenantId: string, userId: string): Promise<UserSkill[]>;
  findUsersWithSkill(tenantId: string, skillId: string, minProficiency?: number): Promise<UserSkill[]>;
  findExpiredCertifications(tenantId: string, asOfDate: Date): Promise<UserSkill[]>;
  updateUserSkill(tenantId: string, id: string, updates: Partial<Omit<UserSkill, 'id' | 'tenantId'>>): Promise<UserSkill>;
  removeUserSkill(tenantId: string, id: string): Promise<void>;

  // Asset category ↔ skill requirements
  createRequirement(requirement: AssetCategorySkillRequirement): Promise<AssetCategorySkillRequirement>;
  findRequirementsByAssetCategory(tenantId: string, assetCategoryId: string): Promise<AssetCategorySkillRequirement[]>;
  findRequirementsBySkill(tenantId: string, skillId: string): Promise<AssetCategorySkillRequirement[]>;
  updateRequirement(tenantId: string, id: string, updates: Partial<Omit<AssetCategorySkillRequirement, 'id' | 'tenantId'>>): Promise<AssetCategorySkillRequirement>;
  deleteRequirement(tenantId: string, id: string): Promise<void>;
}
