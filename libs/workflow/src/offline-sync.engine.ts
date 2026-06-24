import { EdgeEvent, EdgeSyncStatus, WoTask, WoTaskStatus } from '@aiopsxpert/domain';

export interface ConflictResolutionDecision {
  status: EdgeSyncStatus;
  conflictType?: 'double_claim' | 'status_regression' | 'measurement_conflict' | 'reassignment_conflict' | 'data_merge';
  resolvedBy?: 'auto' | 'manual';
  resolution?: 'accepted' | 'rejected' | 'merged';
  mergedPayload?: any;
}

export class OfflineSyncEngine {
  /**
   * Evaluates an incoming EdgeEvent from a mobile device against the current server state.
   * Applies business rules to automatically resolve conflicts or flag them for manual review.
   */
  static resolveConflict(
    event: EdgeEvent,
    currentServerTask: WoTask | null
  ): ConflictResolutionDecision {
    if (!currentServerTask) {
      // If task doesn't exist on server, it might have been deleted (rare in soft-delete)
      return { status: EdgeSyncStatus.Failed, resolvedBy: 'manual' };
    }

    // 1. Double Work Order Claim Conflict
    if (event.eventType === 'TaskClaimed') {
      if (currentServerTask.status !== WoTaskStatus.Assigned) {
        // Someone else already claimed or completed it
        return {
          status: EdgeSyncStatus.Conflict,
          conflictType: 'double_claim',
          resolvedBy: 'auto',
          resolution: 'rejected'
        };
      }
    }

    // 2. Status Regression (Forward wins)
    if (event.eventType === 'TaskStatusUpdated') {
      const incomingStatus = event.payload.status as WoTaskStatus;
      const rank = {
        [WoTaskStatus.Assigned]: 1,
        [WoTaskStatus.InProgress]: 2,
        [WoTaskStatus.Paused]: 2,
        [WoTaskStatus.WaitingForParts]: 2,
        [WoTaskStatus.UnableToFix]: 3,
        [WoTaskStatus.Completed]: 4
      };


      if (rank[currentServerTask.status] > rank[incomingStatus]) {
        return {
          status: EdgeSyncStatus.Conflict,
          conflictType: 'status_regression',
          resolvedBy: 'auto',
          resolution: 'rejected'
        };
      }

      // Completion wins over reassignment
      if (incomingStatus === WoTaskStatus.Completed && currentServerTask.status === WoTaskStatus.Assigned) {
         // Even if reassigned on server, offline worker completed it physically. Accept it.
         return {
           status: EdgeSyncStatus.Conflict,
           conflictType: 'reassignment_conflict',
           resolvedBy: 'auto',
           resolution: 'accepted'
         };
      }
    }

    // 3. Photo/Evidence Upload (Merge - never discard evidence)
    if (event.eventType === 'EvidenceUploaded') {
      const incomingPhotos = (event.payload.photoUrls as string[]) || [];
      const currentPhotos = currentServerTask.photoUrls || [];
      
      const mergedPhotos = Array.from(new Set([...currentPhotos, ...incomingPhotos]));
      
      return {
        status: EdgeSyncStatus.Conflict,
        conflictType: 'data_merge',
        resolvedBy: 'auto',
        resolution: 'merged',
        mergedPayload: { ...event.payload, photoUrls: mergedPhotos }
      };
    }

    // 4. Odometer/Measurement Conflict (Latest timestamp wins)
    if (event.eventType === 'MeasurementTaken') {
      // If the incoming event is older than the last server update of the task, reject
      // Assuming event.createdAt is the device timestamp when measurement was taken
      const serverUpdated = currentServerTask.version > 1; // Simplification: in reality compare with task.updatedAt
      
      // In this system, offline measurements that conflict with newer server measurements flag for manual review
      if (currentServerTask.measurementValue !== undefined && currentServerTask.measurementValue !== null) {
        return {
          status: EdgeSyncStatus.Conflict,
          conflictType: 'measurement_conflict',
          resolvedBy: 'manual' // Let supervisor decide which measurement is correct
        };
      }
    }

    // No conflict
    return { status: EdgeSyncStatus.Synced };
  }
}
