import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import { AssetCategory, IndustryType, TenantConfig } from '@aiopsxpert/domain';
import { PmOnboardingEngine } from './pm-onboarding.engine';

describe('PmOnboardingEngine', () => {
  it('#141 TC2 PM rows stored in uuid columns get uuid ids: schedules seeded for a new tenant', () => {
    const tenantConfig = {
      tenantId: 'tenant_a',
      industryType: IndustryType.General,
      defaultTimezone: 'UTC'
    } as TenantConfig;
    const assetCategories = [{ id: 'category_1', name: 'Safety equipment' }] as AssetCategory[];

    const [seededSchedule] = new PmOnboardingEngine().generateSeedSchedules(tenantConfig, assetCategories);

    expect(isUuid(seededSchedule.id)).toBe(true);
  });
});
