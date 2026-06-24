
import { Repository } from 'typeorm';
import { LineClearanceRecord, LineClearanceRepository, LineClearanceStatus } from '@aiopsxpert/domain';
import { LineClearanceRecordEntity } from '../entities/line-clearance-record.entity';

export class TypeOrmLineClearanceRepository implements LineClearanceRepository {
  constructor(
    private readonly repo: Repository<LineClearanceRecordEntity>,
  ) {}

  private toDomain(e: LineClearanceRecordEntity): LineClearanceRecord {
    return {
      id: e.id,
      tenantId: e.tenantId,
      processWorkflowInstanceId: e.processWorkflowInstanceId,
      batchId: e.batchId,
      topologyNodeId: e.topologyNodeId,
      assetId: e.assetId,
      status: e.status,
      startedAt: e.startedAt,
      completedAt: e.completedAt,
      operatorUserId: e.operatorUserId,
      operatorNotes: e.operatorNotes,
      qaRemarks: e.qaRemarks,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async findById(tenantId: string, id: string): Promise<LineClearanceRecord | null> {
    const e = await this.repo.findOne({ where: { tenantId, id } });
    return e ? this.toDomain(e) : null;
  }

  async findByInstance(
    tenantId: string,
    instanceId: string,
  ): Promise<LineClearanceRecord | null> {
    const e = await this.repo.findOne({
      where: { tenantId, processWorkflowInstanceId: instanceId },
    });
    return e ? this.toDomain(e) : null;
  }

  async listByTenant(
    tenantId: string,
    filter?: { status?: LineClearanceStatus },
  ): Promise<LineClearanceRecord[]> {
    const query = this.repo
      .createQueryBuilder('lc')
      .where('lc.tenant_id = :tenantId', { tenantId });
    if (filter?.status) {
      query.andWhere('lc.status = :status', { status: filter.status });
    }
    query.orderBy('lc.started_at', 'DESC').limit(200);
    const rows = await query.getMany();
    return rows.map((e) => this.toDomain(e));
  }

  async save(record: LineClearanceRecord): Promise<LineClearanceRecord> {
    const saved = await this.repo.save({
      id: record.id,
      tenantId: record.tenantId,
      processWorkflowInstanceId: record.processWorkflowInstanceId,
      batchId: record.batchId,
      topologyNodeId: record.topologyNodeId,
      assetId: record.assetId,
      status: record.status,
      startedAt: record.startedAt,
      completedAt: record.completedAt,
      operatorUserId: record.operatorUserId,
      operatorNotes: record.operatorNotes,
      qaRemarks: record.qaRemarks,
    });
    return this.toDomain(saved);
  }
}
