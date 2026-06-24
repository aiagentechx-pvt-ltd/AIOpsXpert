import { Asset, DowntimeRecord, DowntimeCauseCategory } from '@aiopsxpert/domain';

export class HierarchyEngine {
  /**
   * Calculates the True Downtime state of a child component by evaluating 
   * the active downtime records of both the child itself and its parent asset.
   * If a parent is down, all children are fundamentally inaccessible.
   */
  static evaluateCascadeDowntime(
    targetAssetId: string,
    allAssets: Asset[],
    activeDowntimeRecords: DowntimeRecord[]
  ): DowntimeRecord | null {
    
    // Check direct downtime first
    const directDowntime = activeDowntimeRecords.find(d => d.assetId === targetAssetId);
    if (directDowntime) {
      return directDowntime;
    }

    // Check parent hierarchy for inherited downtime
    const asset = allAssets.find(a => a.id === targetAssetId);
    if (asset && asset.parentAssetId) {
      const parentDowntime = activeDowntimeRecords.find(d => d.assetId === asset.parentAssetId);
      if (parentDowntime) {
        // Return a derived, virtual downtime record for the child
        return {
          id: `derived-from-${parentDowntime.id}`,
          tenantId: parentDowntime.tenantId,
          assetId: targetAssetId,
          workOrderId: parentDowntime.workOrderId,
          startedAt: parentDowntime.startedAt,
          endedAt: parentDowntime.endedAt,
          causeCategory: DowntimeCauseCategory.External, // "External" because the cause is external to this specific child component
          reportedBy: 'System: Cascade Logic',
          reportedAt: parentDowntime.reportedAt,
          impactDescription: `Parent Asset (${asset.parentAssetId}) is currently down. Inherited downtime.`,
          isPlanned: parentDowntime.isPlanned
        };
      }
      
      // If the parent itself is a child of a grand-parent, recurse up the tree
      return this.evaluateCascadeDowntime(asset.parentAssetId, allAssets, activeDowntimeRecords);
    }

    return null; // Asset is online
  }
}
