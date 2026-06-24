import { FeatureFlag } from './interfaces';

export interface FeatureFlagRepository {
  findByTenant(tenantId: string): Promise<FeatureFlag[]>;
  findByKey(tenantId: string, featureKey: string): Promise<FeatureFlag | null>;
  upsert(flag: FeatureFlag): Promise<FeatureFlag>;
  toggleGlobal(featureKey: string, isEnabled: boolean): Promise<void>;
}
