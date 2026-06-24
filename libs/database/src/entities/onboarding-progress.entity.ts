import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { OnboardingSteps } from '@aiopsxpert/domain';

@Entity('onboarding_progress')
export class OnboardingProgressEntity extends BaseTenantEntity {
  @Column({ name: 'user_id' })
  @Index()
  userId!: string;

  @Column({ type: 'jsonb' })
  steps!: OnboardingSteps;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamp' })
  completedAt?: Date;

  @Column({ name: 'skipped_at', nullable: true, type: 'timestamp' })
  skippedAt?: Date;
}
