
import { Repository } from 'typeorm';
import {
  ProcessWorkflowDefinition,
  ProcessWorkflowDefinitionRepository,
  ProcessWorkflowDefinitionVersion,
  ProcessWorkflowDefinitionVersionRepository,
  ProcessWorkflowInstance,
  ProcessWorkflowInstanceRepository,
  ProcessWorkflowStatus,
} from '@aiopsxpert/domain';
import { WorkflowDefinitionEntity } from '../entities/workflow-definition.entity';
import { WorkflowDefinitionVersionEntity } from '../entities/workflow-definition-version.entity';
import { ProcessWorkflowInstanceEntity } from '../entities/process-workflow-instance.entity';

// ── Definition repository ────────────────────────────────────────────────────

export class TypeOrmProcessWorkflowDefinitionRepository implements ProcessWorkflowDefinitionRepository {
  constructor(
    private readonly repo: Repository<WorkflowDefinitionEntity>,
  ) {}

  private toDomain(e: WorkflowDefinitionEntity): ProcessWorkflowDefinition {
    return {
      id: e.id,
      tenantId: e.tenantId,
      code: e.code,
      name: e.name,
      category: e.category,
      description: e.description,
      isActive: e.isActive,
      createdBy: e.createdBy,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async findById(tenantId: string, id: string): Promise<ProcessWorkflowDefinition | null> {
    const e = await this.repo.findOne({ where: { tenantId, id } });
    return e ? this.toDomain(e) : null;
  }

  async findByCode(tenantId: string, code: string): Promise<ProcessWorkflowDefinition | null> {
    const e = await this.repo.findOne({ where: { tenantId, code } });
    return e ? this.toDomain(e) : null;
  }

  async listActive(tenantId: string): Promise<ProcessWorkflowDefinition[]> {
    const rows = await this.repo.find({ where: { tenantId, isActive: true } });
    return rows.map((e) => this.toDomain(e));
  }

  async save(def: ProcessWorkflowDefinition): Promise<ProcessWorkflowDefinition> {
    const saved = await this.repo.save({
      id: def.id,
      tenantId: def.tenantId,
      code: def.code,
      name: def.name,
      category: def.category,
      description: def.description,
      isActive: def.isActive,
      createdBy: def.createdBy,
    });
    return this.toDomain(saved);
  }
}

// ── Definition version repository ───────────────────────────────────────────

export class TypeOrmProcessWorkflowDefinitionVersionRepository
  implements ProcessWorkflowDefinitionVersionRepository {
  constructor(
    private readonly repo: Repository<WorkflowDefinitionVersionEntity>,
  ) {}

  private toDomain(e: WorkflowDefinitionVersionEntity): ProcessWorkflowDefinitionVersion {
    return {
      id: e.id,
      tenantId: e.tenantId,
      definitionId: e.definitionId,
      versionNumber: e.versionNumber,
      displayName: e.displayName,
      stages: e.stages,
      frozenAt: e.frozenAt ?? null,
      frozenBy: e.frozenBy,
      createdBy: e.createdBy,
      createdAt: e.createdAt,
    };
  }

  async findById(tenantId: string, id: string): Promise<ProcessWorkflowDefinitionVersion | null> {
    const e = await this.repo.findOne({ where: { tenantId, id } });
    return e ? this.toDomain(e) : null;
  }

  async findActiveByDefinition(
    tenantId: string,
    definitionId: string,
  ): Promise<ProcessWorkflowDefinitionVersion | null> {
    const e = await this.repo
      .createQueryBuilder('v')
      .where('v.tenant_id = :tenantId', { tenantId })
      .andWhere('v.definition_id = :definitionId', { definitionId })
      .andWhere('v.frozen_at IS NOT NULL')
      .orderBy('v.version_number', 'DESC')
      .limit(1)
      .getOne();
    return e ? this.toDomain(e) : null;
  }

  async listByDefinition(
    tenantId: string,
    definitionId: string,
  ): Promise<ProcessWorkflowDefinitionVersion[]> {
    const rows = await this.repo.find({
      where: { tenantId, definitionId },
      order: { versionNumber: 'ASC' },
    });
    return rows.map((e) => this.toDomain(e));
  }

  async save(version: ProcessWorkflowDefinitionVersion): Promise<ProcessWorkflowDefinitionVersion> {
    const saved = await this.repo.save({
      id: version.id,
      tenantId: version.tenantId,
      definitionId: version.definitionId,
      versionNumber: version.versionNumber,
      displayName: version.displayName,
      stages: version.stages,
      frozenAt: version.frozenAt ?? undefined,
      frozenBy: version.frozenBy,
      createdBy: version.createdBy,
    });
    return this.toDomain(saved);
  }
}

// ── Instance repository ──────────────────────────────────────────────────────

export class TypeOrmProcessWorkflowInstanceRepository implements ProcessWorkflowInstanceRepository {
  constructor(
    private readonly repo: Repository<ProcessWorkflowInstanceEntity>,
  ) {}

  private toDomain(e: ProcessWorkflowInstanceEntity): ProcessWorkflowInstance {
    return {
      id: e.id,
      tenantId: e.tenantId,
      definitionVersionId: e.definitionVersionId,
      topologyNodeId: e.topologyNodeId,
      assetId: e.assetId,
      batchId: e.batchId,
      status: e.status,
      startedBy: e.startedBy,
      startedAt: e.startedAt,
      completedAt: e.completedAt,
      currentStageId: e.currentStageId,
      stages: e.stages,
      operatorNotes: e.operatorNotes,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async findById(tenantId: string, id: string): Promise<ProcessWorkflowInstance | null> {
    const e = await this.repo.findOne({ where: { tenantId, id } });
    return e ? this.toDomain(e) : null;
  }

  async findByBatch(tenantId: string, batchId: string): Promise<ProcessWorkflowInstance[]> {
    const rows = await this.repo.find({ where: { tenantId, batchId } });
    return rows.map((e) => this.toDomain(e));
  }

  async findByAsset(tenantId: string, assetId: string): Promise<ProcessWorkflowInstance[]> {
    const rows = await this.repo.find({ where: { tenantId, assetId } });
    return rows.map((e) => this.toDomain(e));
  }

  async listByTenant(
    tenantId: string,
    filter?: { status?: ProcessWorkflowStatus },
  ): Promise<ProcessWorkflowInstance[]> {
    const query = this.repo.createQueryBuilder('i')
      .where('i.tenant_id = :tenantId', { tenantId });
    if (filter?.status) {
      query.andWhere('i.status = :status', { status: filter.status });
    }
    query.orderBy('i.started_at', 'DESC').limit(200);
    const rows = await query.getMany();
    return rows.map((e) => this.toDomain(e));
  }

  async save(instance: ProcessWorkflowInstance): Promise<ProcessWorkflowInstance> {
    const saved = await this.repo.save({
      id: instance.id,
      tenantId: instance.tenantId,
      definitionVersionId: instance.definitionVersionId,
      topologyNodeId: instance.topologyNodeId,
      assetId: instance.assetId,
      batchId: instance.batchId,
      status: instance.status,
      startedBy: instance.startedBy,
      startedAt: instance.startedAt,
      completedAt: instance.completedAt,
      currentStageId: instance.currentStageId,
      stages: instance.stages,
      operatorNotes: instance.operatorNotes,
    });
    return this.toDomain(saved);
  }
}
