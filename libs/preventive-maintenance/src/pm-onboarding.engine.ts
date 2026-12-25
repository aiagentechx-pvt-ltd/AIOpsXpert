import { AssetCategory, IndustryType, MaintenanceSchedule, IntervalType, PmCategory, PmScheduleStatus } from '@aiopsxpert/domain';
import { TenantConfig } from '@aiopsxpert/domain';
import { INDUSTRY_PM_TEMPLATES, PmTemplateSeed } from './pm-templates.constants';
// Ids are plain uuids, never createId('<prefix>'): the maintenance_schedules table stores id as uuid.
import { createId } from '@aiopsxpert/utils';

export class PmOnboardingEngine {
  /**
   * Given a TenantConfig, returns the PM schedule templates to seed.
   * Each template is a partial MaintenanceSchedule ready to save.
   */
  generateSeedSchedules(
    tenantConfig: TenantConfig,
    assetCategories: AssetCategory[]
  ): Partial<MaintenanceSchedule>[] {
    const templates = INDUSTRY_PM_TEMPLATES[tenantConfig.industryType] || INDUSTRY_PM_TEMPLATES[IndustryType.General];
    const schedules: Partial<MaintenanceSchedule>[] = [];

    for (const template of templates) {
      // Find a matching asset category if possible
      const category = assetCategories.find(c => c.name.toLowerCase().includes(template.category.toLowerCase())) || assetCategories[0];
      
      if (!category) continue; // Skip if no categories exist

      schedules.push({
        id: createId(),
        tenantId: tenantConfig.tenantId,
        code: `PM-SEED-${createId().substring(0, 4).toUpperCase()}`,
        name: template.name,
        category: template.category as PmCategory,
        assetId: 'seed-asset', // This should be linked to a seeded asset or left as a template
        siteId: 'seed-site',
        checklistTemplateId: 'seed-checklist', // Should be linked to a real checklist
        intervalType: template.interval.type,
        intervalValue: template.interval.value,
        timezone: tenantConfig.defaultTimezone,
        dualTriggerMode: 'time_only',
        requiresLoto: template.requiresLoto || false,
        requiresPermit: false,
        status: PmScheduleStatus.Draft,
        autoCreateWorkOrder: false,
        riskClassification: template.riskClassification,
        isActive: true
      });
    }

    return schedules;
  }

  /**
   * Returns the compliance checklist templates for the tenant's industry + country.
   * e.g., pharma+IN → Factory Act + GMP templates
   * e.g., pharma+US → FDA 21 CFR Part 11 templates
   */
  getComplianceTemplates(
    industryType: IndustryType,
    country: string
  ): PmTemplateSeed[] {
    const templates: PmTemplateSeed[] = [];
    
    // Base templates by industry
    if (industryType === IndustryType.Pharma) {
      templates.push({ name: 'GMP Clean Room Protocol', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 30 }, compliance: 'gmp' });
    }

    // Country specific compliance
    if (country === 'IN') {
      templates.push({ name: 'Factory Act 1948 - Safety Inspection', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 180 }, compliance: 'factory_act_1948' });
      templates.push({ name: 'Boiler Act Compliance Check', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 365 }, compliance: 'boiler_act' });
      if (industryType === IndustryType.Pharma || industryType === IndustryType.Automotive) {
        templates.push({ name: 'PESO - Petroleum Storage Safety', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 90 }, compliance: 'peso' });
      }
    } else if (country === 'US') {
       if (industryType === IndustryType.Pharma) {
          templates.push({ name: 'FDA 21 CFR Part 11 Audit', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 365 }, compliance: '21cfr_part11' });
       }
       templates.push({ name: 'OSHA Workplace Safety Inspection', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 90 }, compliance: 'osha' });
    }

    return templates;
  }
}
