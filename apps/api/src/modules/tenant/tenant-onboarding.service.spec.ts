import 'reflect-metadata';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  HEALTHCARE_ASSET_CATEGORIES,
  HEALTHCARE_ASSIGNMENT_RULES,
  HEALTHCARE_CALIBRATION_TEMPLATES,
  HEALTHCARE_DESIGNATIONS,
  HEALTHCARE_SKILLS,
  NABH_TEMPLATES,
} from '@aiopsxpert/healthcare-compliance';
import { INDIA_FACTORY_ACT_TEMPLATES } from '@aiopsxpert/preventive-maintenance';
import { DEFAULT_WO_TYPE_POLICIES } from '@aiopsxpert/workflow';
import { TenantOnboardingService } from './tenant-onboarding.service';

const TENANT_ID = 'tenant-1';
const POLICY_COUNT = Object.keys(DEFAULT_WO_TYPE_POLICIES).length;

const NABH_TASK_COUNT = NABH_TEMPLATES.flatMap((template) => template.tasks).length;
const INDIA_TASK_COUNT = INDIA_FACTORY_ACT_TEMPLATES.flatMap((template) => template.tasks).length;

const MANDATORY_SKILL_COUNT = HEALTHCARE_ASSET_CATEGORIES.filter((category) => category.mandatorySkillCode).length;
const OPTIONAL_SKILL_COUNT = HEALTHCARE_ASSET_CATEGORIES.flatMap((category) => category.optionalSkillCodes).length;

const HOSPITAL_DEFAULT_COUNTS = {
  designations: HEALTHCARE_DESIGNATIONS.length,
  skills: HEALTHCARE_SKILLS.length,
  'asset categories': HEALTHCARE_ASSET_CATEGORIES.length,
  'skill requirements': MANDATORY_SKILL_COUNT + OPTIONAL_SKILL_COUNT,
  'assignment rules': HEALTHCARE_ASSIGNMENT_RULES.length,
  checklists: NABH_TEMPLATES.length,
  'checklist tasks': NABH_TASK_COUNT,
  'work-order type policies': POLICY_COUNT,
};

type Industry = Parameters<TenantOnboardingService['seedTenant']>[1];
type SavedRecord = { id: string; tenantId: string };

/** Everything the service saved, by kind of data. */
let saved: Map<string, SavedRecord[]>;

function savedAs(kind: string): SavedRecord[] {
  return saved.get(kind) ?? [];
}

/** Records what is saved and gives it back, as the real repositories do. */
function saveAs(kind: string) {
  return async (record: SavedRecord) => {
    saved.set(kind, [...savedAs(kind), record]);
    return record;
  };
}

/** Holds only the members onboarding uses. Any other call fails the test, so nothing is saved unseen. It is left untyped. */
function standIn(members: object) {
  return Object.assign(Object.create(null), members);
}

function createService(tenant: { country: string; assetCategories: object[] }): TenantOnboardingService {
  return new TenantOnboardingService(
    standIn({ findByTenant: async () => [], create: saveAs('designations') }),
    standIn({
      findSkillsByTenant: async () => [],
      findRequirementsByAssetCategory: async () => [],
      createSkill: saveAs('skills'),
      createRequirement: saveAs('skill requirements'),
    }),
    standIn({ findByTenant: async () => [], create: saveAs('assignment rules') }),
    standIn({ findByTenantId: async () => ({ tenantId: TENANT_ID, country: tenant.country }) }),
    standIn({
      findAll: async () => [...tenant.assetCategories, ...savedAs('asset categories')],
      save: saveAs('asset categories'),
    }),
    standIn({ upsert: saveAs('work-order type policies') }),
    standIn({
      findAllChecklistTemplates: async () => savedAs('checklists'),
      saveChecklistTemplate: saveAs('checklists'),
      saveTaskTemplate: saveAs('checklist tasks'),
    }),
  );
}

describe('TenantOnboardingService', () => {
  beforeEach(() => {
    saved = new Map();
  });

  const STAFF_DEFAULTS = ['designations', 'skills', 'work-order type policies'];
  const HOSPITAL_DEFAULTS = Object.keys(HOSPITAL_DEFAULT_COUNTS);

  describe.each([
    { assetCategories: [], categories: 'no asset categories' },
    { assetCategories: [{ id: 'category-1', name: 'Pumps' }], categories: 'an asset category' },
  ])('with $categories', ({ assetCategories }) => {
    it.each<{ industry: Industry; createdKinds: string[] }>([
      { industry: 'PHARMA', createdKinds: [...STAFF_DEFAULTS, 'assignment rules'] },
      { industry: 'AUTOMOTIVE', createdKinds: STAFF_DEFAULTS },
      { industry: 'GENERAL', createdKinds: ['work-order type policies'] },
      { industry: 'HOSPITAL', createdKinds: HOSPITAL_DEFAULTS },
    ])('#244 TC1 onboarding saves no maintenance schedule: $industry', async ({ industry, createdKinds }) => {
      await createService({ country: 'US', assetCategories }).seedTenant(TENANT_ID, industry);

      expect([...saved.keys()].sort()).toEqual([...createdKinds].sort());
    });
  });

  it.each<{ industry: Industry; designations: number; skills: number }>([
    { industry: 'PHARMA', designations: 4, skills: 3 },
    { industry: 'AUTOMOTIVE', designations: 3, skills: 3 },
    { industry: 'GENERAL', designations: 0, skills: 0 },
    { industry: 'HOSPITAL', designations: HEALTHCARE_DESIGNATIONS.length, skills: HEALTHCARE_SKILLS.length },
  ])('#244 TC2 onboarding still creates the other defaults: $industry', async ({ industry, designations, skills }) => {
    await createService({ country: 'US', assetCategories: [] }).seedTenant(TENANT_ID, industry);

    expect(savedAs('designations')).toHaveLength(designations);
    expect(savedAs('skills')).toHaveLength(skills);
    expect(savedAs('work-order type policies')).toHaveLength(POLICY_COUNT);
    expect([...saved.values()].flat().every((record) => record.tenantId === TENANT_ID)).toBe(true);
  });

  it('#244 TC2 onboarding still creates the other defaults: a hospital has its asset categories', async () => {
    await createService({ country: 'US', assetCategories: [] }).seedTenant(TENANT_ID, 'HOSPITAL');

    expect(savedAs('asset categories')).toHaveLength(HEALTHCARE_ASSET_CATEGORIES.length);
  });

  it.each([
    { country: 'IN', checklists: INDIA_FACTORY_ACT_TEMPLATES.length },
    { country: 'US', checklists: 0 },
  ])('#244 TC2 only a tenant in India gets the regulatory checklists: $country', async ({ country, checklists }) => {
    await createService({ country, assetCategories: [{ id: 'category-1', name: 'Pumps' }] }).seedTenant(TENANT_ID, 'GENERAL');

    expect(savedAs('checklists')).toHaveLength(checklists);
    expect(saved.has('checklist tasks')).toBe(checklists > 0);
  });

  it('#244 TC1 onboarding saves no maintenance schedule: a tenant in India', async () => {
    await createService({ country: 'IN', assetCategories: [{ id: 'category-1', name: 'Pumps' }] }).seedTenant(TENANT_ID, 'GENERAL');

    expect([...saved.keys()].sort()).toEqual(['checklist tasks', 'checklists', 'work-order type policies']);
  });

  it.each([
    { assetCategories: [], categories: 'no asset categories' },
    {
      assetCategories: [{ id: 'category-1', name: HEALTHCARE_CALIBRATION_TEMPLATES[0].assetCategoryName }],
      categories: 'an asset category that needs calibration',
    },
  ])('#278 TC1 onboarding a hospital saves no calibration schedule: $categories', async ({ assetCategories }) => {
    await createService({ country: 'US', assetCategories }).seedTenant(TENANT_ID, 'HOSPITAL');

    expect([...saved.keys()].sort()).toEqual([...HOSPITAL_DEFAULTS].sort());
  });

  it.each<{ industry: Industry; country: string; savedCounts: Record<string, number> }>([
    {
      industry: 'PHARMA',
      country: 'US',
      savedCounts: { designations: 4, skills: 3, 'assignment rules': 1, 'work-order type policies': POLICY_COUNT },
    },
    {
      industry: 'AUTOMOTIVE',
      country: 'US',
      savedCounts: { designations: 3, skills: 3, 'work-order type policies': POLICY_COUNT },
    },
    { industry: 'GENERAL', country: 'US', savedCounts: { 'work-order type policies': POLICY_COUNT } },
    { industry: 'HOSPITAL', country: 'US', savedCounts: HOSPITAL_DEFAULT_COUNTS },
    {
      industry: 'HOSPITAL',
      country: 'IN',
      savedCounts: {
        ...HOSPITAL_DEFAULT_COUNTS,
        checklists: NABH_TEMPLATES.length + INDIA_FACTORY_ACT_TEMPLATES.length,
        'checklist tasks': NABH_TASK_COUNT + INDIA_TASK_COUNT,
      },
    },
  ])(
    '#278 TC2 onboarding still creates the other defaults: $industry in $country',
    async ({ industry, country, savedCounts }) => {
      await createService({ country, assetCategories: [] }).seedTenant(TENANT_ID, industry);

      const countsByKind = Object.fromEntries([...saved].map(([kind, records]) => [kind, records.length]));
      expect(countsByKind).toEqual(savedCounts);
    },
  );
});
