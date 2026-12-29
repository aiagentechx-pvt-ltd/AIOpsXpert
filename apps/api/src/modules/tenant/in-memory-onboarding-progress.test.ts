import { OnboardingProgress, OnboardingProgressRepository } from '@aiopsxpert/domain';

export class InMemoryOnboardingProgressRepository implements OnboardingProgressRepository {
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
