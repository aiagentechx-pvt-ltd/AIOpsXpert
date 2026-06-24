import { Repository, IsNull, LessThan } from 'typeorm';
import type {
  AiSuggestion,
  AiSuggestionRepository,
  AiSuggestionStatus,
  AiSuggestionType,
  AiSuggestionPolicy,
  AiSuggestionPolicyRepository,
} from '@aiopsxpert/domain';
import { AiSuggestionEntity, AiSuggestionPolicyEntity } from '../entities/ai-suggestion.entity';

export class TypeOrmAiSuggestionRepository implements AiSuggestionRepository {
  constructor(private readonly repo: Repository<AiSuggestionEntity>) {}

  async save(suggestion: AiSuggestion): Promise<AiSuggestion> {
    const entity = this.repo.create(this.toEntity(suggestion));
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<AiSuggestion | null> {
    const entity = await this.repo.findOne({ where: { tenantId, id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByTenant(
    tenantId: string,
    filters: { status?: AiSuggestionStatus; assetId?: string; type?: AiSuggestionType } = {},
  ): Promise<AiSuggestion[]> {
    const where: any = { tenantId };
    if (filters.status) where.status = filters.status;
    if (filters.assetId) where.assetId = filters.assetId;
    if (filters.type) where.suggestionType = filters.type;
    const entities = await this.repo.find({ where, order: { proposedAt: 'DESC' } });
    return entities.map((e) => this.toDomain(e));
  }

  async update(tenantId: string, id: string, updates: Partial<AiSuggestion>): Promise<AiSuggestion> {
    await this.repo.update({ tenantId, id }, updates as any);
    const updated = await this.repo.findOneOrFail({ where: { tenantId, id } });
    return this.toDomain(updated);
  }

  async expireStale(tenantId: string, now: Date): Promise<number> {
    const result = await this.repo.update(
      { tenantId, status: 'proposed', expiresAt: LessThan(now) },
      { status: 'expired' },
    );
    return result.affected ?? 0;
  }

  private toDomain(e: AiSuggestionEntity): AiSuggestion {
    return {
      id: e.id,
      tenantId: e.tenantId,
      suggestionType: e.suggestionType,
      sourceModelKey: e.sourceModelKey,
      sourcePromptId: e.sourcePromptId,
      confidence: e.confidence,
      payload: e.payload,
      status: e.status,
      explanation: e.explanation,
      rollbackPolicy: e.rollbackPolicy,
      assetId: e.assetId,
      workOrderId: e.workOrderId,
      proposedAt: e.proposedAt,
      expiresAt: e.expiresAt,
      decidedBy: e.decidedBy,
      decidedAt: e.decidedAt,
      decisionReason: e.decisionReason,
    };
  }

  private toEntity(d: AiSuggestion): Partial<AiSuggestionEntity> {
    return {
      id: d.id,
      tenantId: d.tenantId,
      suggestionType: d.suggestionType,
      sourceModelKey: d.sourceModelKey,
      sourcePromptId: d.sourcePromptId,
      confidence: d.confidence,
      payload: d.payload,
      status: d.status,
      explanation: d.explanation,
      rollbackPolicy: d.rollbackPolicy,
      assetId: d.assetId,
      workOrderId: d.workOrderId,
      proposedAt: d.proposedAt,
      expiresAt: d.expiresAt,
      decidedBy: d.decidedBy,
      decidedAt: d.decidedAt,
      decisionReason: d.decisionReason,
    };
  }
}

export class TypeOrmAiSuggestionPolicyRepository implements AiSuggestionPolicyRepository {
  constructor(private readonly repo: Repository<AiSuggestionPolicyEntity>) {}

  async findByType(tenantId: string, suggestionType: AiSuggestionType): Promise<AiSuggestionPolicy | null> {
    const entity = await this.repo.findOne({ where: { tenantId, suggestionType } });
    return entity ? this.toDomain(entity) : null;
  }

  async findAll(tenantId: string): Promise<AiSuggestionPolicy[]> {
    const entities = await this.repo.find({ where: { tenantId } });
    return entities.map((e) => this.toDomain(e));
  }

  async save(policy: AiSuggestionPolicy): Promise<AiSuggestionPolicy> {
    const entity = this.repo.create(policy as Partial<AiSuggestionPolicyEntity>);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(e: AiSuggestionPolicyEntity): AiSuggestionPolicy {
    return {
      id: e.id,
      tenantId: e.tenantId,
      suggestionType: e.suggestionType,
      requiresApproval: e.requiresApproval,
      minConfidenceForAuto: e.minConfidenceForAuto,
      approverRoleType: e.approverRoleType,
      expiryMinutes: e.expiryMinutes,
      isActive: e.isActive,
    };
  }
}
