import { Injectable, Inject } from '@nestjs/common';
import {
  ONBOARDING_PROGRESS_REPOSITORY,
  OnboardingProgressRepository,
  OnboardingProgress,
  TenantContext,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

type OnboardingStepKey = keyof OnboardingProgress['steps'];

@Injectable()
export class TenantOnboardingProgressService {
  constructor(
    private readonly tenantContext: TenantContext,
    @Inject(ONBOARDING_PROGRESS_REPOSITORY)
    private readonly repo: OnboardingProgressRepository,
  ) {}

  async getProgress(userId: string): Promise<OnboardingProgress> {
    const tenantId = this.tenantContext.tenantId;
    const existing = await this.repo.findByUser(tenantId, userId);
    if (existing) return existing;

    // First-time user: create a fresh record
    return this.repo.upsert({
      // Ids are plain uuids, never createId('<prefix>'): the onboarding_progress table stores id as uuid.
      id: createId(),
      tenantId,
      userId,
      steps: {
        siteCreated: false,
        assetCreated: false,
        workOrderCreated: false,
        workOrderAssigned: false,
        workOrderCompleted: false,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async markStep(userId: string, step: OnboardingStepKey): Promise<OnboardingProgress> {
    const progress = await this.getProgress(userId);
    progress.steps[step] = true;

    // Auto-complete when all steps done
    const allDone = Object.values(progress.steps).every(Boolean);
    if (allDone && !progress.completedAt) {
      progress.completedAt = new Date();
    }

    return this.repo.upsert(progress);
  }

  async skip(userId: string): Promise<OnboardingProgress> {
    const progress = await this.getProgress(userId);
    if (!progress.skippedAt) {
      progress.skippedAt = new Date();
      return this.repo.upsert(progress);
    }
    return progress;
  }

  isComplete(progress: OnboardingProgress): boolean {
    return Boolean(progress.completedAt) || Boolean(progress.skippedAt);
  }
}
