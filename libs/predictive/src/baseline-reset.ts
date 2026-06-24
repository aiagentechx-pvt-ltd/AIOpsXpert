/**
 * Resets streaming baseline state on operational events.
 *
 * Why: after a PM completes / a downtime is resolved / an asset is moved,
 * the readings that follow are NOT samples from the pre-event distribution.
 * Scoring them against the pre-event baseline produces a wave of false-
 * positive anomalies. The pipeline subscribes to the relevant event-bus
 * topics and calls this service to wipe the EWMA accumulators for the
 * affected scope.
 */

import type { AssetBaselineV2Repository } from '@aiopsxpert/domain';

export type ResetScope = 'all' | { readingType: string };

export interface ResetResult {
  /** Number of baseline rows whose streaming state was zeroed. */
  resetCount: number;
}

export class BaselineResetService {
  constructor(private readonly baselineRepo: AssetBaselineV2Repository) {}

  async resetForAsset(tenantId: string, assetId: string, scope: ResetScope = 'all'): Promise<ResetResult> {
    const readingType = scope === 'all' ? undefined : scope.readingType;
    const resetCount = await this.baselineRepo.resetForAsset(tenantId, assetId, readingType);
    return { resetCount };
  }
}
