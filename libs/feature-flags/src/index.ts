import { FeatureFlagRepository, FeatureFlag } from '@aiopsxpert/domain';
import { CacheService } from '@aiopsxpert/cache';

export { FEATURE_FLAG_REPOSITORY } from '@aiopsxpert/domain';

const CACHE_TTL_SECONDS = 5 * 60; // 5 minutes

export class FeatureFlagService {
  private readonly cache = CacheService.create();

  constructor(private readonly repository: FeatureFlagRepository) {}

  private getCacheKey(tenantId: string, flagName: string): string {
    return `ff:${tenantId}:${flagName}`;
  }

  private async getFlag(tenantId: string, flagName: string): Promise<FeatureFlag | null> {
    const key = this.getCacheKey(tenantId, flagName);
    const cached = await this.cache.get<FeatureFlag>(key);
    if (cached !== null) return cached;

    const flag = await this.repository.findByKey(tenantId, flagName);
    if (flag !== null) {
      await this.cache.set(key, flag, CACHE_TTL_SECONDS);
    }
    return flag;
  }

  async isEnabled(tenantId: string, flagName: string): Promise<boolean> {
    const flag = await this.getFlag(tenantId, flagName);

    if (!flag) {
      return false;
    }

    if (!flag.isEnabled) {
      return false;
    }

    if (flag.enabledForTenants && flag.enabledForTenants.length > 0) {
      if (!flag.enabledForTenants.includes(tenantId)) {
        return false;
      }
    }

    if (flag.enabledForPercentage !== undefined && flag.enabledForPercentage < 100) {
      const hash = this.hashString(tenantId);
      return (hash % 100) < flag.enabledForPercentage;
    }

    return true;
  }

  async getVariant(tenantId: string, flagName: string): Promise<string | null> {
    const isEnabled = await this.isEnabled(tenantId, flagName);
    if (!isEnabled) {
      return null;
    }
    return 'enabled';
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  async clearCache(): Promise<void> {
    await this.cache.flush('ff:');
  }
}
