/**
 * Mobile offline-sync hardening — shared types between mobile and API.
 *
 * Conflict resolution is recorded in `conflict_resolution_log` so audit can
 * reconstruct what the technician saw vs the server canonical state. Force
 * overwrites require a reason.
 *
 * The upload-queue types stay mobile-side (SQLite); only the presigned-URL
 * request/response is shared.
 */

export type ConflictDecision = 'server' | 'local' | 'force';

export type UploadScope = 'work_order' | 'inspection' | 'calibration' | 'incident' | 'misc';

export interface PresignedUploadRequest {
  mimeType: string;
  scope: UploadScope;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  s3Key: string;
  expiresAt: Date;
}

export interface ConflictResolutionLog {
  id: string;
  tenantId: string;
  entityType: string;
  entityId: string;
  decision: ConflictDecision;
  /** Required when decision === 'force'. Server enforces. */
  reason?: string;
  decidedBy: string;
  decidedAt: Date;
  /** Snapshot of the server-canonical state at decision time. */
  serverStateJson: Record<string, unknown>;
  /** Snapshot of the technician's local change. */
  localStateJson: Record<string, unknown>;
}

export const CONFLICT_RESOLUTION_LOG_REPOSITORY = 'CONFLICT_RESOLUTION_LOG_REPOSITORY';

export interface ConflictResolutionLogRepository {
  save(log: ConflictResolutionLog): Promise<ConflictResolutionLog>;
  findByEntity(tenantId: string, entityType: string, entityId: string): Promise<ConflictResolutionLog[]>;
}
