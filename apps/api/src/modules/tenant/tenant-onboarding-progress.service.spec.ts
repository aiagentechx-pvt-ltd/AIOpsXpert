import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import { OnboardingProgress, OnboardingProgressRepository, TenantContext } from '@aiopsxpert/domain';
import { TenantOnboardingProgressService } from './tenant-onboarding-progress.service';

class InMemoryOnboardingProgressRepository implements OnboardingProgressRepository {
  readonly saved: OnboardingProgress[] = [];

  async findByUser(tenantId: string, userId: string): Promise<OnboardingProgress | null> {
    return this.saved.find((progress) => progress.tenantId === tenantId && progress.userId === userId) ?? null;
  }

  /** Keeps every call, so a test sees a second save. */
  async upsert(progress: OnboardingProgress): Promise<OnboardingProgress> {
    this.saved.push(progress);
    return progress;
  }
}

describe('TenantOnboardingProgressService', () => {
  function setUp() {
    const repository = new InMemoryOnboardingProgressRepository();
    const service = new TenantOnboardingProgressService(new TenantContext('tenant-a'), repository);
    return { service, repository };
  }

  it('#320 TC1 the first read creates a record with a plain uuid in the signed-in tenant', async () => {
    const { service, repository } = setUp();

    await service.getProgress('user-1');

    expect(repository.saved).toHaveLength(1);
    const [created] = repository.saved;
    expect(isUuid(created.id)).toBe(true);
    expect(created).toMatchObject({ tenantId: 'tenant-a', userId: 'user-1' });
  });

  it('#320 TC2 the second read returns the same record and creates no other', async () => {
    const { service, repository } = setUp();

    const first = await service.getProgress('user-1');
    const second = await service.getProgress('user-1');

    expect(second).toEqual(first);
    expect(repository.saved).toHaveLength(1);
  });
});
