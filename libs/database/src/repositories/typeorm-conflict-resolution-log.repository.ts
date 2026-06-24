import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { ConflictResolutionLog, ConflictResolutionLogRepository } from '@aiopsxpert/domain';
import { ConflictResolutionLogEntity } from '../entities/conflict-resolution-log.entity';

@Injectable()
export class TypeOrmConflictResolutionLogRepository implements ConflictResolutionLogRepository {
  constructor(
    @InjectRepository(ConflictResolutionLogEntity)
    private readonly repo: Repository<ConflictResolutionLogEntity>,
  ) {}

  private toDomain(e: ConflictResolutionLogEntity): ConflictResolutionLog {
    return {
      id: e.id,
      tenantId: e.tenantId,
      entityType: e.entityType,
      entityId: e.entityId,
      decision: e.decision as ConflictResolutionLog['decision'],
      reason: e.reason,
      decidedBy: e.decidedBy,
      decidedAt: e.decidedAt,
      serverStateJson: e.serverState,
      localStateJson: e.localState,
    };
  }

  async save(log: ConflictResolutionLog): Promise<ConflictResolutionLog> {
    const e = new ConflictResolutionLogEntity();
    e.id = log.id;
    e.tenantId = log.tenantId;
    e.entityType = log.entityType;
    e.entityId = log.entityId;
    e.decision = log.decision;
    e.reason = log.reason;
    e.decidedBy = log.decidedBy;
    e.decidedAt = log.decidedAt;
    e.serverState = log.serverStateJson;
    e.localState = log.localStateJson;
    const saved = await this.repo.save(e);
    return this.toDomain(saved);
  }

  async findByEntity(tenantId: string, entityType: string, entityId: string): Promise<ConflictResolutionLog[]> {
    const rows = await this.repo.find({
      where: { tenantId, entityType, entityId },
      order: { decidedAt: 'DESC' },
    });
    return rows.map((r) => this.toDomain(r));
  }
}
