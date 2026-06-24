import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  OnboardingProgressRepository,
  OnboardingProgress,
  ONBOARDING_PROGRESS_REPOSITORY,
} from '@aiopsxpert/domain';
import { OnboardingProgressEntity } from '../entities/onboarding-progress.entity';

@Injectable()
export class TypeOrmOnboardingProgressRepository implements OnboardingProgressRepository {
  constructor(
    @InjectRepository(OnboardingProgressEntity)
    private readonly repo: Repository<OnboardingProgressEntity>,
  ) {}

  async findByUser(tenantId: string, userId: string): Promise<OnboardingProgress | null> {
    const entity = await this.repo.findOne({ where: { tenantId, userId } });
    return entity ? this.toModel(entity) : null;
  }

  async upsert(progress: OnboardingProgress): Promise<OnboardingProgress> {
    const existing = await this.repo.findOne({
      where: { tenantId: progress.tenantId, userId: progress.userId },
    });

    if (existing) {
      existing.steps = progress.steps as any;
      existing.completedAt = progress.completedAt;
      existing.skippedAt = progress.skippedAt;
      await this.repo.save(existing);
      return this.toModel(existing);
    }

    const entity = this.repo.create({
      id: progress.id,
      tenantId: progress.tenantId,
      userId: progress.userId,
      steps: progress.steps as any,
      completedAt: progress.completedAt,
      skippedAt: progress.skippedAt,
    });
    await this.repo.save(entity);
    return this.toModel(entity);
  }

  private toModel(e: OnboardingProgressEntity): OnboardingProgress {
    return {
      id: e.id,
      tenantId: e.tenantId,
      userId: e.userId,
      steps: e.steps as any,
      completedAt: e.completedAt,
      skippedAt: e.skippedAt,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }
}

export const ONBOARDING_PROGRESS_REPOSITORY_PROVIDER = {
  provide: ONBOARDING_PROGRESS_REPOSITORY,
  useClass: TypeOrmOnboardingProgressRepository,
};
