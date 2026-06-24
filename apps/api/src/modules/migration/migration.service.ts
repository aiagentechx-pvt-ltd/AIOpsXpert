import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  MigrationJob,
  MigrationRollbackExpiredError,
  MigrationRollbackNotFoundError,
  MigrationStatus,
  ASSET_REPOSITORY,
  AssetRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  MIGRATION_SNAPSHOT_REPOSITORY,
  MigrationSnapshot,
  MigrationSnapshotRepository,
} from '@aiopsxpert/domain';
import { MigrationEngine, MIGRATION_TEMPLATES, MIGRATION_PLAYBOOKS } from '@aiopsxpert/migration';
import { createId } from '@aiopsxpert/utils';
import { AppAuditService } from '../audit/app-audit.service';

const ROLLBACK_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export interface CapturedRow {
  entityType: 'ASSET' | 'WORK_ORDER';
  entityId: string;
  /** Pre-state — null when this row is being created by the import. */
  preState: Record<string, unknown> | null;
}

export interface RollbackResult {
  restored: number;
  softDeleted: number;
  jobId: string;
}

@Injectable()
export class MigrationService {
  private readonly logger = new Logger(MigrationService.name);

  constructor(
    @Inject(ASSET_REPOSITORY)
    private readonly assetRepo: AssetRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
    @Inject(MIGRATION_SNAPSHOT_REPOSITORY)
    private readonly snapshotRepo: MigrationSnapshotRepository,
    private readonly engine: MigrationEngine,
    private readonly auditService: AppAuditService,
  ) {}

  async createJob(tenantId: string, payload: Partial<MigrationJob>): Promise<MigrationJob> {
    const job: MigrationJob = {
      id: createId('mig'),
      tenantId,
      source: payload.source!,
      status: MigrationStatus.Pending,
      fileName: payload.fileName!,
      fileUrl: payload.fileUrl!,
      mappings: payload.mappings || [],
      stats: { totalRows: 0, processedRows: 0, failedRows: 0 },
      importBatchId: createId('batch'),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return job;
  }

  /**
   * Persist pre-states for every row touched by an import, so the 30-day
   * rollback window can restore them. Called by `processJob` after the
   * pre-state for each row has been read and BEFORE the write.
   */
  async captureSnapshots(
    tenantId: string,
    migrationJobId: string,
    importBatchId: string,
    rows: CapturedRow[],
  ): Promise<void> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ROLLBACK_WINDOW_MS);
    const snapshots: MigrationSnapshot[] = rows.map((row) => ({
      id: createId('mig_snap'),
      tenantId,
      migrationJobId,
      importBatchId,
      entityType: row.entityType,
      entityId: row.entityId,
      preState: row.preState,
      createdAt: now,
      expiresAt,
    }));
    await this.snapshotRepo.saveMany(snapshots);
  }

  async processJob(tenantId: string, jobId: string, data: any[]): Promise<void> {
    this.logger.log(`Processing migration job ${jobId} for tenant ${tenantId}`);

    // Snapshot capture lives here once the actual import logic is fleshed out.
    // The flow will be: read pre-state per row → captureSnapshots(...) → write rows.

    for (const row of data) {
      try {
        // const transformed = this.engine.transformRow(row, mappings);
        // await this.assetRepo.save(transformed);
      } catch (err) {
        this.logger.error(`Failed to process row in job ${jobId}`, err);
      }
    }
  }

  async rollbackJob(tenantId: string, jobId: string, performedBy: string): Promise<RollbackResult> {
    const oldest = await this.snapshotRepo.oldestForJob(tenantId, jobId);
    if (!oldest) {
      throw new MigrationRollbackNotFoundError(jobId);
    }
    if (Date.now() - oldest.getTime() > ROLLBACK_WINDOW_MS) {
      throw new MigrationRollbackExpiredError(jobId, oldest);
    }

    const snapshots = await this.snapshotRepo.findByJob(tenantId, jobId);
    let restored = 0;
    let softDeleted = 0;

    for (const snap of snapshots) {
      try {
        if (snap.preState === null) {
          // Row was created by the import → soft-delete it.
          if (snap.entityType === 'ASSET') {
            await this.assetRepo.save({
              id: snap.entityId,
              tenantId,
              isDeleted: true,
              deletedAt: new Date(),
            } as never);
            softDeleted++;
          } else if (snap.entityType === 'WORK_ORDER') {
            await this.woRepo.save({
              id: snap.entityId,
              tenantId,
              isDeleted: true,
              deletedAt: new Date(),
            } as never);
            softDeleted++;
          }
        } else {
          // Row was updated → restore the pre-state.
          if (snap.entityType === 'ASSET') {
            await this.assetRepo.save({ ...(snap.preState as object), id: snap.entityId, tenantId } as never);
            restored++;
          } else if (snap.entityType === 'WORK_ORDER') {
            await this.woRepo.save({ ...(snap.preState as object), id: snap.entityId, tenantId } as never);
            restored++;
          }
        }
      } catch (err) {
        this.logger.error(`Rollback failed for ${snap.entityType} ${snap.entityId} in job ${jobId}`, err);
      }
    }

    await this.auditService.record({
      entityType: 'MIGRATION_JOB',
      entityId: jobId,
      action: 'ROLLBACK',
      newValue: { restored, softDeleted, snapshotsConsumed: snapshots.length },
      context: { tenantId, performedBy },
    });

    await this.snapshotRepo.deleteByJob(tenantId, jobId);

    return { restored, softDeleted, jobId };
  }

  getTemplates() {
    return MIGRATION_TEMPLATES;
  }

  getPlaybooks() {
    return MIGRATION_PLAYBOOKS;
  }
}
