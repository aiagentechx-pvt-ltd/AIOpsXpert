import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { Designation, DesignationTier, RoleType, Skill } from '@aiopsxpert/domain';
import { AppDataSource } from '../data-source';
import { DesignationEntity } from '../entities/designation.entity';
import { SkillEntity } from '../entities/skill.entity';
import { SkillRequirementEntity } from '../entities/skill-requirement.entity';
import { UserSkillEntity } from '../entities/user-skill.entity';
import { TypeOrmDesignationRepository } from './typeorm-designation.repository';
import { TypeOrmSkillRepository } from './typeorm-skill.repository';

describe('Designation and skill codes', () => {
  // tenantId and id are `uuid` columns, so both must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Not a code that onboarding seeds, so other rows in the database cannot clash with it.
  const CODE = `T255-${uuidv4()}`;

  let designationRepo: TypeOrmDesignationRepository;
  let skillRepo: TypeOrmSkillRepository;

  function designationFor(tenantId: string): Designation {
    return {
      id: uuidv4(),
      tenantId,
      name: 'HVAC Technician',
      code: CODE,
      defaultRoleTypes: [RoleType.Executor],
      tier: DesignationTier.Field,
      isActive: true
    };
  }

  function skillFor(tenantId: string): Skill {
    return { id: uuidv4(), tenantId, name: 'Cleanroom Protocol', code: CODE, category: 'safety', isActive: true };
  }

  const codeUniquenessCases = [
    {
      table: 'designations',
      constraint: 'UQ_designations_tenant_code',
      create: (tenantId: string) => designationRepo.create(designationFor(tenantId)),
      list: (tenantId: string) => designationRepo.findByTenant(tenantId)
    },
    {
      table: 'skills',
      constraint: 'UQ_skills_tenant_code',
      create: (tenantId: string) => skillRepo.createSkill(skillFor(tenantId)),
      list: (tenantId: string) => skillRepo.findSkillsByTenant(tenantId)
    }
  ];

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    designationRepo = new TypeOrmDesignationRepository(AppDataSource.getRepository(DesignationEntity));
    skillRepo = new TypeOrmSkillRepository(
      AppDataSource.getRepository(SkillEntity),
      AppDataSource.getRepository(UserSkillEntity),
      AppDataSource.getRepository(SkillRequirementEntity)
    );
  });

  beforeEach(deleteRowsOfBothTenants);

  afterAll(async () => {
    if (!AppDataSource.isInitialized) return;
    await deleteRowsOfBothTenants();
    await AppDataSource.destroy();
  });

  async function deleteRowsOfBothTenants(): Promise<void> {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(DesignationEntity).delete({ tenantId });
      await AppDataSource.getRepository(SkillEntity).delete({ tenantId });
    }
  }

  it.each(codeUniquenessCases)('#255 TC1 two tenants can use the same code: $table', async ({ create, list }) => {
    const rowOfTenantA = await create(TENANT_A);
    const rowOfTenantB = await create(TENANT_B);

    expect(await list(TENANT_A)).toEqual([rowOfTenantA]);
    expect(await list(TENANT_B)).toEqual([rowOfTenantB]);
  });

  it.each(codeUniquenessCases)('#255 TC2 a code is unique inside one tenant: $table', async ({ constraint, create, list }) => {
    const firstRow = await create(TENANT_A);

    await expect(create(TENANT_A)).rejects.toThrow(
      `duplicate key value violates unique constraint "${constraint}"`
    );
    expect(await list(TENANT_A)).toEqual([firstRow]);
  });
});
