import { Injectable, Inject, Logger } from '@nestjs/common';
import {
  AI_SUGGESTION_REPOSITORY,
  AI_SUGGESTION_POLICY_REPOSITORY,
  ASSET_NOTE_REPOSITORY,
  AiSuggestion,
  AiSuggestionRepository,
  AiSuggestionPolicy,
  AiSuggestionPolicyRepository,
  AiSuggestionStatus,
  AiSuggestionType,
  AiSuggestionExpiredError,
  AiSuggestionAlreadyDecidedError,
  AssetNoteRepository,
  TenantContext,
  EntityNotFoundError,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrderType,
  WorkOrderPriority,
  WorkOrderStatus,
  EVENT_BUS,
  EventBus,
  WORKFLOW_ENGINE,
} from '@aiopsxpert/domain';
import { evaluatePolicy, isTerminalStatus, isExpired } from '@aiopsxpert/ai';
import { WorkflowEngine } from '@aiopsxpert/workflow';
// Ids are plain uuids, never createId('<prefix>'): the tables written here store id as uuid.
import { createId } from '@aiopsxpert/utils';

@Injectable()
export class AiSuggestionService {
  private readonly logger = new Logger(AiSuggestionService.name);

  constructor(
    @Inject(AI_SUGGESTION_REPOSITORY)
    private readonly repo: AiSuggestionRepository,
    @Inject(AI_SUGGESTION_POLICY_REPOSITORY)
    private readonly policyRepo: AiSuggestionPolicyRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly woRepo: WorkOrderRepository,
    @Inject(ASSET_NOTE_REPOSITORY)
    private readonly noteRepo: AssetNoteRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Inject(WORKFLOW_ENGINE) private readonly workflow: WorkflowEngine,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  /**
   * Creates an AI suggestion and auto-executes it if the tenant policy allows.
   * Called internally by predictive/PM/anomaly services — not directly by end users.
   */
  async propose(input: {
    suggestionType: AiSuggestionType;
    sourceModelKey: string;
    sourcePromptId?: string;
    confidence: number;
    payload: Record<string, any>;
    explanation: string;
    assetId?: string;
    rollbackPolicy?: string;
  }): Promise<AiSuggestion> {
    const tenantId = this.tenantId;
    const policy = await this.policyRepo.findByType(tenantId, input.suggestionType);

    const now = new Date();
    const expiryMinutes = policy?.expiryMinutes ?? 1440;

    let enrichedExplanation = input.explanation;
    if (input.assetId) {
      const recentNotes = await this.noteRepo.findByAsset(tenantId, input.assetId, { limit: 5, includeUnpinned: true });
      if (recentNotes.length > 0) {
        const noteContext = recentNotes
          .map((n) => `[Note #${n.id.slice(-6)} by ${n.authorDesignation ?? n.authorId} (${n.noteType})]: ${n.body}`)
          .join('\n');
        enrichedExplanation = `${input.explanation}\n\nRelevant operational memory:\n${noteContext}`;
      }
    }

    const suggestion: AiSuggestion = {
      id: createId(),
      tenantId,
      suggestionType: input.suggestionType,
      sourceModelKey: input.sourceModelKey,
      sourcePromptId: input.sourcePromptId,
      confidence: input.confidence,
      payload: input.payload,
      status: 'proposed',
      explanation: enrichedExplanation,
      rollbackPolicy: input.rollbackPolicy,
      assetId: input.assetId,
      proposedAt: now,
      expiresAt: new Date(now.getTime() + expiryMinutes * 60 * 1000),
    };

    const decision = evaluatePolicy({ suggestion, policy });

    if (decision === 'auto_execute') {
      const executed = await this.executeAction(tenantId, suggestion);
      return this.repo.save({ ...suggestion, ...executed, status: 'auto_executed' } as AiSuggestion);
    }

    const saved = await this.repo.save(suggestion);
    await this.eventBus.publish({
      eventType: 'ai.suggestion.proposed',
      tenantId,
      payload: { suggestionId: saved.id, type: saved.suggestionType, confidence: saved.confidence },
    } as any);
    return saved;
  }

  async list(filters: { status?: AiSuggestionStatus; assetId?: string; type?: AiSuggestionType }) {
    return this.repo.findByTenant(this.tenantId, filters);
  }

  async getById(id: string): Promise<AiSuggestion> {
    const suggestion = await this.repo.findById(this.tenantId, id);
    if (!suggestion) throw new EntityNotFoundError('AiSuggestion', id);
    return suggestion;
  }

  async approve(id: string, decidedBy: string, reason?: string): Promise<AiSuggestion> {
    const suggestion = await this.getById(id);
    this.assertDecidable(suggestion);

    const executed = await this.executeAction(this.tenantId, suggestion);
    const updated = await this.repo.update(this.tenantId, id, {
      ...executed,
      status: 'approved',
      decidedBy,
      decidedAt: new Date(),
      decisionReason: reason,
    });

    await this.eventBus.publish({
      eventType: 'ai.suggestion.approved',
      tenantId: this.tenantId,
      payload: { suggestionId: id, decidedBy, workOrderId: updated.workOrderId },
    } as any);
    return updated;
  }

  async reject(id: string, decidedBy: string, reason: string): Promise<AiSuggestion> {
    const suggestion = await this.getById(id);
    this.assertDecidable(suggestion);

    const updated = await this.repo.update(this.tenantId, id, {
      status: 'rejected',
      decidedBy,
      decidedAt: new Date(),
      decisionReason: reason,
    });

    await this.eventBus.publish({
      eventType: 'ai.suggestion.rejected',
      tenantId: this.tenantId,
      payload: { suggestionId: id, decidedBy, reason },
    } as any);
    return updated;
  }

  async getExplanation(id: string): Promise<{ explanation: string; confidence: number; sourceModelKey: string; payload: Record<string, any> }> {
    const suggestion = await this.getById(id);
    return {
      explanation: suggestion.explanation,
      confidence: suggestion.confidence,
      sourceModelKey: suggestion.sourceModelKey,
      payload: suggestion.payload,
    };
  }

  async updatePolicy(policy: Omit<AiSuggestionPolicy, 'id'>): Promise<AiSuggestionPolicy> {
    const existing = await this.policyRepo.findByType(this.tenantId, policy.suggestionType);
    return this.policyRepo.save({
      ...policy,
      // The policy comes from the request body, so its tenantId is never trusted.
      tenantId: this.tenantId,
      id: existing?.id ?? createId(),
    } as AiSuggestionPolicy);
  }

  private assertDecidable(suggestion: AiSuggestion): void {
    if (isTerminalStatus(suggestion.status)) {
      throw new AiSuggestionAlreadyDecidedError(suggestion.id, suggestion.status);
    }
    if (isExpired(suggestion)) {
      throw new AiSuggestionExpiredError(suggestion.id);
    }
  }

  /**
   * Materialises the payload of an approved/auto-executed suggestion.
   * Currently handles 'create_work_order'; other types are extensible here.
   */
  private async executeAction(tenantId: string, suggestion: AiSuggestion): Promise<Partial<AiSuggestion>> {
    if (suggestion.suggestionType === 'create_work_order') {
      const p = suggestion.payload as any;
      const wo = this.workflow.createWorkOrder({
        tenantId,
        siteId: p.siteId ?? 'default',
        title: p.title,
        description: p.description,
        type: (p.type as WorkOrderType) ?? WorkOrderType.Predictive,
        priority: (p.priority as WorkOrderPriority) ?? WorkOrderPriority.High,
        createdBy: 'system:ai-suggestion',
        startAsDraft: true,
      });
      const saved = await this.woRepo.saveWorkOrder(wo.workOrder);
      if (p.assetId) {
        await this.woRepo.saveWorkOrderAsset({
          id: createId(),
          tenantId,
          workOrderId: saved.id,
          assetId: p.assetId,
        });
      }
      this.logger.log(`AI suggestion ${suggestion.id} materialised as WO ${saved.id}`);
      return { workOrderId: saved.id };
    }
    return {};
  }
}
