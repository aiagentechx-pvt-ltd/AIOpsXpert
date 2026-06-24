import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  DESIGNATION_REPOSITORY,
  DesignationRepository,
  SKILL_REPOSITORY,
  SkillRepository,
  ASSIGNMENT_RULE_REPOSITORY,
  AssignmentRuleRepository,
  DesignationTier,
  RoleType,
  AssignmentStrategyType,
  WorkOrderPriority,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  ASSET_CATEGORY_REPOSITORY,
  AssetCategoryRepository,
  PM_SCHEDULE_REPOSITORY,
  PmScheduleRepository,
  PM_CATEGORY_CONFIG_REPOSITORY,
  MaintenanceSchedule,
  WO_TYPE_POLICY_REPOSITORY,
  WoTypePolicyRepository,
  WorkOrderType,
  CALIBRATION_SCHEDULE_REPOSITORY,
  CalibrationScheduleRepository,
  CalibrationIntervalType,
  CalibrationSchedule,
  TEMPLATE_REPOSITORY,
  TemplateRepository,
  IndustryType,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { PmOnboardingEngine, instantiateIndiaTemplates } from '@aiopsxpert/preventive-maintenance';
import { DEFAULT_WO_TYPE_POLICIES } from '@aiopsxpert/workflow';
import {
  HEALTHCARE_DESIGNATIONS,
  HEALTHCARE_SKILLS,
  HEALTHCARE_ASSET_CATEGORIES,
  HEALTHCARE_ASSIGNMENT_RULES,
  HEALTHCARE_CALIBRATION_TEMPLATES,
  instantiateNabhTemplates,
} from '@aiopsxpert/healthcare-compliance';

@Injectable()
export class TenantOnboardingService {
  private readonly logger = new Logger(TenantOnboardingService.name);

  constructor(
    @Inject(DESIGNATION_REPOSITORY)
    private readonly designationRepository: DesignationRepository,
    @Inject(SKILL_REPOSITORY)
    private readonly skillRepository: SkillRepository,
    @Inject(ASSIGNMENT_RULE_REPOSITORY)
    private readonly assignmentRuleRepository: AssignmentRuleRepository,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    @Inject(ASSET_CATEGORY_REPOSITORY)
    private readonly assetCategoryRepo: AssetCategoryRepository,
    @Inject(PM_SCHEDULE_REPOSITORY)
    private readonly pmRepo: PmScheduleRepository,
    @Inject(WO_TYPE_POLICY_REPOSITORY)
    private readonly policyRepo: WoTypePolicyRepository,
    @Inject(CALIBRATION_SCHEDULE_REPOSITORY)
    private readonly calibrationRepo: CalibrationScheduleRepository,
    @Inject(TEMPLATE_REPOSITORY)
    private readonly templateRepo: TemplateRepository,
    private readonly onboardingEngine: PmOnboardingEngine
  ) {}

  async seedTenant(tenantId: string, industry: 'PHARMA' | 'AUTOMOTIVE' | 'GENERAL' | 'HOSPITAL') {
    if (industry === 'PHARMA') {
      await this.seedPharma(tenantId);
    } else if (industry === 'AUTOMOTIVE') {
      await this.seedAutomotive(tenantId);
    } else if (industry === 'HOSPITAL') {
      await this.seedHealthcare(tenantId);
    }

    // Seed PM templates
    const tenantConfig = await this.tenantConfigRepo.findByTenantId(tenantId);
    if (tenantConfig) {
      const categories = await this.assetCategoryRepo.findAll(tenantId);
      const seedSchedules = this.onboardingEngine.generateSeedSchedules(tenantConfig, categories);
      for (const s of seedSchedules) {
        await this.pmRepo.save(s as MaintenanceSchedule);
      }
    }

    // Seed Work Order Type Policies
    for (const [type, defaults] of Object.entries(DEFAULT_WO_TYPE_POLICIES)) {
      await this.policyRepo.upsert({
        ...defaults,
        id: uuidv4(),
        tenantId,
        workOrderType: type as WorkOrderType,
        isActive: true
      });
    }

    // Seed Calibration Templates for Pharma/Manufacturing
    if (tenantConfig?.enableCalibration) {
      await this.seedCalibrationTemplates(tenantId, industry);
    }

    // Seed Indian Factory Act / Boilers Act / PESO / CPCB checklist templates when the
    // tenant is registered in India. Idempotent: we skip if any India template name
    // already exists for the tenant.
    if (tenantConfig && this.isIndianTenant(tenantConfig)) {
      await this.seedIndiaRegulatoryTemplates(tenantId);
    }
  }

  private isIndianTenant(config: { country?: string }): boolean {
    if (!config?.country) return false;
    const code = String(config.country).trim().toUpperCase();
    return code === 'IN' || code === 'IND' || code === 'INDIA';
  }

  /**
   * Drops the Factory Act / Boilers Act / PESO / CPCB checklist templates into the
   * tenant's template repository. Existing templates with the same name are left
   * alone — supervisors may have already customised them.
   */
  private async seedIndiaRegulatoryTemplates(tenantId: string): Promise<void> {
    const existing = await this.templateRepo.findAllChecklistTemplates(tenantId);
    const existingNames = new Set(existing.map((t) => t.name));

    const { checklists, tasks } = instantiateIndiaTemplates(tenantId, uuidv4);
    let seededCount = 0;

    for (const checklist of checklists) {
      if (existingNames.has(checklist.name)) continue;
      await this.templateRepo.saveChecklistTemplate(checklist);
      const tasksForChecklist = tasks.filter((t) => (t as any).checklistTemplateId === checklist.id);
      for (const task of tasksForChecklist) {
        const saveTask = (this.templateRepo as any).saveTaskTemplate;
        if (typeof saveTask === 'function') {
          await saveTask.call(this.templateRepo, task);
        }
      }
      seededCount += 1;
    }

    this.logger.log(`Seeded ${seededCount} India regulatory templates for tenant ${tenantId}`);
  }

  private async seedCalibrationTemplates(tenantId: string, industry: string) {
    // Example seed: Instrument calibration
    // In a real scenario, we'd find all instruments and assign schedules.
    // Here we'll just define the logic.
    const categories = await this.assetCategoryRepo.findAll(tenantId);
    const instrumentCat = categories.find(c => c.name.toLowerCase().includes('instrument') || c.name.toLowerCase().includes('scale'));
    
    if (instrumentCat) {
      // Logic would go here to find assets and link them.
      // Since this is a template seed, we might create a "Template Schedule" or just log.
      // But for production ready, we should at least seed common standards.
    }
  }

  private async seedPharma(tenantId: string) {
    // 1. Designations
    const designations = [
      { name: 'Calibration Specialist', code: 'PH-CAL', tier: DesignationTier.Senior, roles: [RoleType.Executor, RoleType.Approver] },
      { name: 'HVAC Technician', code: 'PH-HVAC', tier: DesignationTier.Field, roles: [RoleType.Executor] },
      { name: 'QA Inspector', code: 'PH-QA', tier: DesignationTier.Management, roles: [RoleType.Approver] },
      { name: 'Maintenance Lead', code: 'PH-LEAD', tier: DesignationTier.Management, roles: [RoleType.Planner, RoleType.Approver] }
    ];

    for (const d of designations) {
      await this.designationRepository.create({
        id: uuidv4(),
        tenantId,
        name: d.name,
        code: d.code,
        tier: d.tier,
        defaultRoleTypes: d.roles,
        isActive: true
      });
    }

    // 2. Skills
    const skills = [
      { name: 'Cleanroom Protocol', code: 'SK-CLEAN', category: 'safety' as const },
      { name: 'Autoclave Maintenance', code: 'SK-AUTO', category: 'technical' as const },
      { name: 'GxP Documentation', code: 'SK-GXP', category: 'general' as const }
    ];

    for (const s of skills) {
      await this.skillRepository.createSkill({
        id: uuidv4(),
        tenantId,
        name: s.name,
        code: s.code,
        category: s.category,
        isActive: true
      });
    }

    // 3. Assignment Rules
    await this.assignmentRuleRepository.create({
      id: uuidv4(),
      tenantId,
      name: 'Critical Equipment Skill Match',
      priority: 1,
      isActive: true,
      conditions: {
        workOrderPriorities: [WorkOrderPriority.Critical]
      },
      strategy: {
        type: AssignmentStrategyType.SkillMatch,
        requireAllMandatorySkills: true,
        preferHigherProficiency: true,
        allowCrossSkill: false,
        maxConcurrentTasks: 2,
        autoAssign: true
      }
    });
  }

  private async seedAutomotive(tenantId: string) {
    // 1. Designations
    const designations = [
      { name: 'Robot Technician', code: 'AU-ROBOT', tier: DesignationTier.Senior, roles: [RoleType.Executor] },
      { name: 'Welding Specialist', code: 'AU-WELD', tier: DesignationTier.Field, roles: [RoleType.Executor] },
      { name: 'Body Shop Lead', code: 'AU-BODY', tier: DesignationTier.Management, roles: [RoleType.Planner] }
    ];

    for (const d of designations) {
      await this.designationRepository.create({
        id: uuidv4(),
        tenantId,
        name: d.name,
        code: d.code,
        tier: d.tier,
        defaultRoleTypes: d.roles,
        isActive: true
      });
    }

    // 2. Skills
    const skills = [
      { name: 'Fanuc Robot Programming', code: 'SK-FANUC', category: 'technical' as const },
      { name: 'MIG Welding', code: 'SK-WELD', category: 'technical' as const },
      { name: 'Hydraulic Press Repair', code: 'SK-HYD', category: 'technical' as const }
    ];

    for (const s of skills) {
      await this.skillRepository.createSkill({
        id: uuidv4(),
        tenantId,
        name: s.name,
        code: s.code,
        category: s.category,
        isActive: true
      });
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Healthcare / Hospital vertical seeding
  // ─────────────────────────────────────────────────────────────────────────────

  private async seedHealthcare(tenantId: string): Promise<void> {
    this.logger.log(`Seeding healthcare vertical for tenant ${tenantId}`);

    // 1. Designations — idempotent: skip if code already exists
    const existingDesignations = await this.designationRepository.findByTenant(tenantId);
    const existingDesignationCodes = new Set(existingDesignations.map((d) => d.code));

    for (const d of HEALTHCARE_DESIGNATIONS) {
      if (existingDesignationCodes.has(d.code)) continue;
      await this.designationRepository.create({
        id: uuidv4(),
        tenantId,
        name: d.name,
        code: d.code,
        tier: d.tier,
        defaultRoleTypes: d.defaultRoleTypes,
        isActive: true,
      });
    }

    // 2. Skills — idempotent: skip if code already exists; build code→id map for later use
    const existingSkills = await this.skillRepository.findSkillsByTenant(tenantId);
    const skillCodeToId = new Map(existingSkills.map((s) => [s.code, s.id]));

    for (const s of HEALTHCARE_SKILLS) {
      if (skillCodeToId.has(s.code)) continue;
      const created = await this.skillRepository.createSkill({
        id: uuidv4(),
        tenantId,
        name: s.name,
        code: s.code,
        category: s.category,
        isActive: true,
      });
      skillCodeToId.set(s.code, created.id);
    }

    // 3. Asset categories — idempotent: skip if name exists; build name→id map
    const existingCategories = await this.assetCategoryRepo.findAll(tenantId);
    const categoryNameToId = new Map(existingCategories.map((c) => [c.name, c.id]));

    for (const cat of HEALTHCARE_ASSET_CATEGORIES) {
      if (!categoryNameToId.has(cat.name)) {
        const created = await this.assetCategoryRepo.save({
          id: uuidv4(),
          tenantId,
          name: cat.name,
          industryType: IndustryType.Hospital,
          criticalityDefault: cat.criticalityDefault,
        } as any);
        categoryNameToId.set(cat.name, created.id);
      }

      // 3a. Skill requirements — link mandatory skill to category
      const categoryId = categoryNameToId.get(cat.name)!;
      if (cat.mandatorySkillCode) {
        const skillId = skillCodeToId.get(cat.mandatorySkillCode);
        if (skillId) {
          const existingReqs = await this.skillRepository.findRequirementsByAssetCategory(tenantId, categoryId);
          const alreadyLinked = existingReqs.some((r) => r.skillId === skillId && r.isMandatory);
          if (!alreadyLinked) {
            await this.skillRepository.createRequirement({
              id: uuidv4(),
              tenantId,
              assetCategoryId: categoryId,
              skillId,
              minProficiency: 3,
              isMandatory: true,
            });
          }
        }
      }

      // 3b. Optional skills at proficiency ≥ 2
      for (const optCode of cat.optionalSkillCodes) {
        const skillId = skillCodeToId.get(optCode);
        if (!skillId) continue;
        const existingReqs = await this.skillRepository.findRequirementsByAssetCategory(tenantId, categoryId);
        const alreadyLinked = existingReqs.some((r) => r.skillId === skillId);
        if (!alreadyLinked) {
          await this.skillRepository.createRequirement({
            id: uuidv4(),
            tenantId,
            assetCategoryId: categoryId,
            skillId,
            minProficiency: 2,
            isMandatory: false,
          });
        }
      }
    }

    // 4. Assignment rules — idempotent: skip if name exists
    const existingRules = await this.assignmentRuleRepository.findByTenant(tenantId);
    const existingRuleNames = new Set(existingRules.map((r) => r.name));

    for (const rule of HEALTHCARE_ASSIGNMENT_RULES) {
      if (existingRuleNames.has(rule.name)) continue;

      const resolvedCategoryIds = (rule.conditions.assetCategoryNames ?? [])
        .map((name) => categoryNameToId.get(name))
        .filter((id): id is string => !!id);

      await this.assignmentRuleRepository.create({
        id: uuidv4(),
        tenantId,
        name: rule.name,
        priority: rule.priority,
        isActive: true,
        conditions: {
          assetCategoryIds: resolvedCategoryIds,
          workOrderPriorities: rule.conditions.workOrderPriorities ?? [],
        },
        strategy: rule.strategy,
      });
    }

    // 5. NABH checklist templates (idempotent: checks by name)
    await this.seedNabhTemplates(tenantId);

    // 6. Calibration schedule templates per medical asset category
    await this.seedHealthcareCalibrationTemplates(tenantId, categoryNameToId, skillCodeToId);

    this.logger.log(`Healthcare seeding complete for tenant ${tenantId}`);
  }

  private async seedHealthcareCalibrationTemplates(
    tenantId: string,
    categoryNameToId: Map<string, string>,
    skillCodeToId: Map<string, string>,
  ): Promise<void> {
    let seededCount = 0;

    for (const tmpl of HEALTHCARE_CALIBRATION_TEMPLATES) {
      const assetCategoryId = categoryNameToId.get(tmpl.assetCategoryName);
      if (!assetCategoryId) continue;

      // Idempotent: skip if a schedule with same (assetCategoryId, calibrationType) exists
      const existing = await (this.calibrationRepo as any).findByAssetCategoryId?.(tenantId, assetCategoryId) ?? [];
      const alreadyExists = (existing as any[]).some((s: any) => s.calibrationType === tmpl.calibrationType);
      if (alreadyExists) continue;

      const assignedSkillId = tmpl.requiredSkillCode ? skillCodeToId.get(tmpl.requiredSkillCode) : undefined;

      const schedule: CalibrationSchedule = {
        id: uuidv4(),
        tenantId,
        assetCategoryId,
        calibrationType: tmpl.calibrationType,
        intervalValue: tmpl.intervalMonths,
        intervalType: 'months' as CalibrationIntervalType,
        standard: tmpl.standard,
        notes: tmpl.notes,
        assignedSkillId,
        isActive: true,
        createdAt: new Date(),
      } as any;

      await this.calibrationRepo.save(schedule);
      seededCount++;
    }

    this.logger.log(`Seeded ${seededCount} healthcare calibration schedule templates for tenant ${tenantId}`);
  }

  private async seedNabhTemplates(tenantId: string): Promise<void> {
    const existing = await this.templateRepo.findAllChecklistTemplates(tenantId);
    const existingNames = new Set(existing.map((t) => t.name));

    const { checklists, tasks } = instantiateNabhTemplates(tenantId, uuidv4);
    let seededCount = 0;

    for (const checklist of checklists) {
      if (existingNames.has(checklist.name)) continue;
      await this.templateRepo.saveChecklistTemplate(checklist);
      const tasksForChecklist = tasks.filter((t) => (t as any).checklistTemplateId === checklist.id);
      for (const task of tasksForChecklist) {
        const saveTask = (this.templateRepo as any).saveTaskTemplate;
        if (typeof saveTask === 'function') {
          await saveTask.call(this.templateRepo, task);
        }
      }
      seededCount += 1;
    }

    this.logger.log(`Seeded ${seededCount} NABH compliance templates for tenant ${tenantId}`);
  }
}
