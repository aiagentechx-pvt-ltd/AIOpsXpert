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
  UnauthorizedError,
  VersionConflictError,
  WorkOrder,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WorkOrderType,
  WorkOrderPriority,
  WorkOrderStatus,
  EVENT_BUS,
  EventBus,
  WORKFLOW_ENGINE,
} from '@aiopsxpert/domain';
import { ApproveAiSuggestionRequest, RejectAiSuggestionRequest } from '@aiopsxpert/api-contracts';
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
      version: 1,
    };

    const decision = evaluatePolicy({ suggestion, policy });

    if (decision === 'auto_execute') {
      const workOrder = this.draftWorkOrder(suggestion);
      if (workOrder) await this.saveWorkOrder(suggestion, workOrder);
      return this.repo.save({ ...suggestion, workOrderId: workOrder?.id, status: 'auto_executed' });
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

  /**
   * Records the approval before saving its work order, so that of two people approving at the
   * same moment the second fails without creating a second work order.
   */
  async approve(id: string, request: ApproveAiSuggestionRequest): Promise<AiSuggestion> {
    const { reason, expectedVersion } = request;
    const decidedBy = this.signedInUserId();
    const suggestion = await this.getById(id);
    this.assertDecidable(suggestion, expectedVersion);

    const workOrder = this.draftWorkOrder(suggestion);
    const approved = await this.repo.update(this.tenantId, id, {
      expectedVersion,
      updates: {
        status: 'approved',
        workOrderId: workOrder?.id,
        decidedBy,
        decidedAt: new Date(),
        decisionReason: reason,
      },
    });
    if (workOrder) await this.saveWorkOrderOrReopen(approved, workOrder);

    await this.eventBus.publish({
      eventType: 'ai.suggestion.approved',
      tenantId: this.tenantId,
      payload: { suggestionId: id, decidedBy, workOrderId: approved.workOrderId },
    } as any);
    return approved;
  }

  async reject(id: string, request: RejectAiSuggestionRequest): Promise<AiSuggestion> {
    const { reason, expectedVersion } = request;
    const decidedBy = this.signedInUserId();
    const suggestion = await this.getById(id);
    this.assertDecidable(suggestion, expectedVersion);

    const updated = await this.repo.update(this.tenantId, id, {
      expectedVersion,
      updates: { status: 'rejected', decidedBy, decidedAt: new Date(), decisionReason: reason },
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

  /** Who decides always comes from the token, never from the request. */
  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('Deciding on an AI suggestion needs a signed-in user: the token carries no user id');
    }
    return userId;
  }

  private assertDecidable(suggestion: AiSuggestion, expectedVersion: number): void {
    // First, so that a user who saw an older version learns that someone else changed the suggestion.
    if (suggestion.version !== expectedVersion) {
      throw new VersionConflictError('AiSuggestion', suggestion.id, expectedVersion, suggestion.version);
    }
    if (isTerminalStatus(suggestion.status)) {
      throw new AiSuggestionAlreadyDecidedError(suggestion.id, suggestion.status);
    }
    if (isExpired(suggestion)) {
      throw new AiSuggestionExpiredError(suggestion.id);
    }
  }

  /**
   * The work order an approved or auto-executed suggestion asks for, not saved yet.
   * Only 'create_work_order' suggestions ask for one.
   */
  private draftWorkOrder(suggestion: AiSuggestion): WorkOrder | undefined {
    if (suggestion.suggestionType !== AiSuggestionType.CreateWorkOrder) return undefined;

    const p = suggestion.payload as any;
    return this.workflow.createWorkOrder({
      tenantId: suggestion.tenantId,
      siteId: p.siteId ?? 'default',
      title: p.title,
      description: p.description,
      type: (p.type as WorkOrderType) ?? WorkOrderType.Predictive,
      priority: (p.priority as WorkOrderPriority) ?? WorkOrderPriority.High,
      createdBy: 'system:ai-suggestion',
      startAsDraft: true,
    }).workOrder;
  }

  private async saveWorkOrder(suggestion: AiSuggestion, workOrder: WorkOrder): Promise<void> {
    await this.woRepo.saveWorkOrder(workOrder);
    const { assetId } = suggestion.payload;
    if (assetId && typeof assetId === 'string') {
      await this.woRepo.saveWorkOrderAsset({
        id: createId(),
        tenantId: suggestion.tenantId,
        workOrderId: workOrder.id,
        assetId,
      });
    }
    this.logger.log(`AI suggestion ${suggestion.id} materialised as WO ${workOrder.id}`);
  }

  private async saveWorkOrderOrReopen(approved: AiSuggestion, workOrder: WorkOrder): Promise<void> {
    try {
      await this.saveWorkOrder(approved, workOrder);
    } catch (error) {
      // An approval without its work order would hide the suggestion for good, so it goes back to the inbox.
      this.logger.error(`AI suggestion ${approved.id} is reopened: work order ${workOrder.id} was not saved completely`, error);
      await this.repo.reopen(approved.tenantId, approved.id, approved.version);
      throw error;
    }
  }
}
