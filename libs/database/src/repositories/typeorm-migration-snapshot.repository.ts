import { Repository } from 'typeorm';
import { MigrationSnapshot, MigrationSnapshotRepository } from '@aiopsxpert/domain';
import { MigrationSnapshotEntity } from '../entities/migration-snapshot.entity';

export class TypeOrmMigrationSnapshotRepository implements MigrationSnapshotRepository {
  constructor(private readonly repo: Repository<MigrationSnapshotEntity>) {}

  private toDomain(e: MigrationSnapshotEntity): MigrationSnapshot {
    return {
      id: e.id,
      tenantId: e.tenantId,
      migrationJobId: e.migrationJobId,
      importBatchId: e.importBatchId,
      entityType: e.entityType,
      entityId: e.entityId,
      preState: (e.preState as Record<string, unknown> | null) ?? null,
      createdAt: e.createdAt,
      expiresAt: e.expiresAt,
    };
  }

  private toEntity(s: MigrationSnapshot): MigrationSnapshotEntity {
    const e = new MigrationSnapshotEntity();
    e.id = s.id;
    e.tenantId = s.tenantId;
    e.migrationJobId = s.migrationJobId;
    e.importBatchId = s.importBatchId;
    e.entityType = s.entityType;
    e.entityId = s.entityId;
    e.preState = s.preState ?? null;
    e.expiresAt = s.expiresAt;
    return e;
  }

  async saveMany(snapshots: MigrationSnapshot[]): Promise<MigrationSnapshot[]> {
    if (snapshots.length === 0) return [];
    const entities = snapshots.map((s) => this.toEntity(s));
    const saved = await this.repo.save(entities);
    return saved.map((e) => this.toDomain(e));
  }

  async findByJob(tenantId: string, migrationJobId: string): Promise<MigrationSnapshot[]> {
    const entities = await this.repo.find({
      where: { tenantId, migrationJobId },
      order: { createdAt: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async oldestForJob(tenantId: string, migrationJobId: string): Promise<Date | null> {
    const e = await this.repo.findOne({
      where: { tenantId, migrationJobId },
      order: { createdAt: 'ASC' },
    });
    return e?.createdAt ?? null;
  }

  async deleteByJob(tenantId: string, migrationJobId: string): Promise<number> {
    const result = await this.repo.delete({ tenantId, migrationJobId });
    return result.affected ?? 0;
  }
}
