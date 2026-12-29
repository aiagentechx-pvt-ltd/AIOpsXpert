import { IsIn } from 'class-validator';
import type { OnboardingProgress } from '@aiopsxpert/domain';

// The compiler refuses a name that is no step, but not a missing one: a new step must be added here too.
const ONBOARDING_STEPS = [
  'siteCreated',
  'assetCreated',
  'workOrderCreated',
  'workOrderAssigned',
  'workOrderCompleted',
] as const satisfies readonly (keyof OnboardingProgress['steps'])[];

const SAMPLE_DATA_INDUSTRIES = ['PHARMA', 'AUTOMOTIVE', 'GENERAL'] as const;

export class MarkOnboardingStepRequest {
  @IsIn(ONBOARDING_STEPS)
  step!: (typeof ONBOARDING_STEPS)[number];
}

export class SeedSampleDataRequest {
  @IsIn(SAMPLE_DATA_INDUSTRIES)
  industry!: (typeof SAMPLE_DATA_INDUSTRIES)[number];
}
