import { BaseApiClient } from './base.client';

export class TenantClient extends BaseApiClient {
  public static readonly BASE_PATH = '';
  public static readonly ROUTES = {
    CAPABILITIES: 'settings/capabilities',
    SEED_SAMPLE_DATA: 'api/v1/tenants/current/seed-sample-data',
    ONBOARDING_PROGRESS: 'api/v1/tenants/current/onboarding-progress',
    ONBOARDING_STEP: 'api/v1/tenants/current/onboarding-progress/step',
    ONBOARDING_SKIP: 'api/v1/tenants/current/onboarding-progress/skip',
  } as const;

  async getCapabilities(): Promise<string[]> {
    const res = await this.get<any>(`/${TenantClient.ROUTES.CAPABILITIES}`);
    return res?.capabilities ?? res?.data?.capabilities ?? [];
  }

  async seedSampleData(industry: string): Promise<any> {
    return this.post(`/${TenantClient.ROUTES.SEED_SAMPLE_DATA}`, { industry });
  }

  async getOnboardingProgress(): Promise<any> {
    return this.get<any>(`/${TenantClient.ROUTES.ONBOARDING_PROGRESS}`);
  }

  async markOnboardingStep(stepKey: string): Promise<void> {
    await this.patch<void>(`/${TenantClient.ROUTES.ONBOARDING_STEP}`, { stepKey });
  }

  async skipOnboarding(): Promise<void> {
    await this.post<void>(`/${TenantClient.ROUTES.ONBOARDING_SKIP}`, {});
  }
}
