import { Inject, Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  PROCESS_WORKFLOW_DEFINITION_VERSION_REPOSITORY,
  PROCESS_WORKFLOW_INSTANCE_REPOSITORY,
  REGULATED_AUDIT_LEDGER_REPOSITORY,
  EVIDENCE_RECORD_REPOSITORY,
  LINE_CLEARANCE_REPOSITORY,
  ProcessWorkflowDefinitionVersionRepository,
  ProcessWorkflowInstanceRepository,
  RegulatedAuditLedgerRepository,
  EvidenceRecordRepository,
  LineClearanceRepository,
  TenantContext,
  ProcessWorkflowInstance,
  LineClearanceRecord,
  ObservabilityContext,
  JsonObject,
} from '@aiopsxpert/domain';
import { ProcessWorkflowEngine } from '@aiopsxpert/process-workflow';
import {
  StartLineClearanceDto,
  RespondChecklistItemDto,
  SignGateDto,
  RejectGateDto,
  RecordEvidenceDto,
} from '@aiopsxpert/api-contracts';
import { SignatureChallenge, SignatureCompletion } from '@aiopsxpert/esignature';

@Injectable()
export class LineClearanceService {
  private readonly engine = new ProcessWorkflowEngine();

  constructor(
    @Inject(PROCESS_WORKFLOW_DEFINITION_VERSION_REPOSITORY)
    private readonly versionRepo: ProcessWorkflowDefinitionVersionRepository,
    @Inject(PROCESS_WORKFLOW_INSTANCE_REPOSITORY)
    private readonly instanceRepo: ProcessWorkflowInstanceRepository,
    @Inject(REGULATED_AUDIT_LEDGER_REPOSITORY)
    private readonly ledgerRepo: RegulatedAuditLedgerRepository,
    @Inject(EVIDENCE_RECORD_REPOSITORY)
    private readonly evidenceRepo: EvidenceRecordRepository,
    @Inject(LINE_CLEARANCE_REPOSITORY)
    private readonly lcRepo: LineClearanceRepository,
    private readonly tenantCtx: TenantContext,
  ) {}

  private get tenantId() { return this.tenantCtx.tenantId; }
  private get actorId() { return this.tenantCtx.userId ?? 'system'; }

  private buildCtx(deviceOccurredAt?: string): ObservabilityContext {
    return {
      requestId: this.tenantCtx.requestId,
      correlationId: this.tenantCtx.correlationId ?? uuidv4(),
      traceId: this.tenantCtx.traceId,
      trustedOccurredAt: new Date(),
      deviceOccurredAt: deviceOccurredAt ? new Date(deviceOccurredAt) : undefined,
      actorId: this.actorId,
    };
  }

  private async appendLedger(
    aggregateId: string,
    aggregateType: string,
    eventType: string,
    eventId: string,
    ctx: ObservabilityContext,
    actionDetail: JsonObject,
  ) {
    const last = await this.ledgerRepo.getLastRow(this.tenantId, aggregateType, aggregateId);
    return this.ledgerRepo.append({
      tenantId: this.tenantId,
      aggregateType,
      aggregateId,
      sequence: (last?.sequence ?? 0) + 1,
      eventType,
      eventId,
      actorId: ctx.actorId,
      actionDetail,
      prevHash: last?.rowHash ?? null,
      requestId: ctx.requestId,
      correlationId: ctx.correlationId,
      traceId: ctx.traceId,
      trustedOccurredAt: ctx.trustedOccurredAt,
      deviceOccurredAt: ctx.deviceOccurredAt,
    });
  }

  async startLineClearance(dto: StartLineClearanceDto): Promise<ProcessWorkflowInstance> {
    const ctx = this.buildCtx(dto.deviceOccurredAt);

    const version = await this.versionRepo.findById(this.tenantId, dto.definitionVersionId);
    if (!version) {
      throw new NotFoundException(`Definition version ${dto.definitionVersionId} not found`);
    }
    if (!version.frozenAt) {
      throw new ConflictException('Definition version is not frozen (not yet activated)');
    }

    const { instance, events } = this.engine.startInstance({
      tenantId: this.tenantId,
      definitionVersion: version,
      topologyNodeId: dto.topologyNodeId,
      assetId: dto.assetId,
      batchId: dto.batchId,
      ctx,
    });

    const saved = await this.instanceRepo.save(instance);

    const lcRecord: LineClearanceRecord = {
      id: uuidv4(),
      tenantId: this.tenantId,
      processWorkflowInstanceId: saved.id,
      batchId: dto.batchId,
      topologyNodeId: dto.topologyNodeId,
      assetId: dto.assetId,
      status: 'in_progress',
      startedAt: ctx.trustedOccurredAt,
      operatorUserId: this.actorId,
      operatorNotes: dto.operatorNotes,
      createdAt: ctx.trustedOccurredAt,
      updatedAt: ctx.trustedOccurredAt,
    };
    await this.lcRepo.save(lcRecord);

    if (events.length > 0) {
      await this.appendLedger(saved.id, 'ProcessWorkflowInstance', events[0].eventType, events[0].id, ctx, {
        definitionVersionId: dto.definitionVersionId,
        assetId: dto.assetId ?? null,
        topologyNodeId: dto.topologyNodeId ?? null,
        batchId: dto.batchId ?? null,
      });
    }

    return saved;
  }

  async getLineClearance(instanceId: string): Promise<ProcessWorkflowInstance> {
    const instance = await this.instanceRepo.findById(this.tenantId, instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);
    return instance;
  }

  async listLineClearances(status?: string): Promise<ProcessWorkflowInstance[]> {
    return this.instanceRepo.listByTenant(this.tenantId, status ? { status: status as any } : undefined);
  }

  async respondChecklistItem(instanceId: string, dto: RespondChecklistItemDto): Promise<ProcessWorkflowInstance> {
    const ctx = this.buildCtx(dto.deviceOccurredAt);

    const instance = await this.instanceRepo.findById(this.tenantId, instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);

    const version = await this.versionRepo.findById(this.tenantId, instance.definitionVersionId);
    if (!version) throw new NotFoundException('Definition version not found');

    const { instance: updated, events } = this.engine.respondChecklist({
      instance,
      stageId: dto.stageDefinitionId,
      itemId: dto.itemDefinitionId,
      response: dto.response,
      ctx,
    });

    const saved = await this.instanceRepo.save(updated);

    if (events.length > 0) {
      await this.appendLedger(saved.id, 'ProcessWorkflowInstance', events[0].eventType, events[0].id, ctx, {
        stageDefinitionId: dto.stageDefinitionId,
        itemDefinitionId: dto.itemDefinitionId,
      });
    }

    return saved;
  }

  async signGate(instanceId: string, dto: SignGateDto): Promise<ProcessWorkflowInstance> {
    const ctx = this.buildCtx(dto.deviceOccurredAt);

    const instance = await this.instanceRepo.findById(this.tenantId, instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);

    const version = await this.versionRepo.findById(this.tenantId, instance.definitionVersionId);
    if (!version) throw new NotFoundException('Definition version not found');

    const auditLedgerRowId = uuidv4();

    const challenge: SignatureChallenge = {
      id: dto.challengeEventId,
      tenantId: this.tenantId,
      instanceId,
      stageId: dto.stageDefinitionId,
      gateId: dto.gateDefinitionId,
      userId: this.actorId,
      method: dto.signatureMethod,
      issuedAt: ctx.trustedOccurredAt,
      expiresAt: new Date(ctx.trustedOccurredAt.getTime() + 5 * 60 * 1000),
    };

    const completion: SignatureCompletion = {
      challengeId: dto.challengeEventId,
      tenantId: this.tenantId,
      instanceId,
      stageId: dto.stageDefinitionId,
      gateId: dto.gateDefinitionId,
      userId: this.actorId,
      method: dto.signatureMethod,
      completedAt: ctx.trustedOccurredAt,
    };

    const { instance: updated, events } = this.engine.signGate({
      instance,
      stageId: dto.stageDefinitionId,
      gateId: dto.gateDefinitionId,
      challenge,
      completion,
      auditLedgerRowId,
      definitionVersion: version,
      ctx,
    });

    const saved = await this.instanceRepo.save(updated);

    if (events.length > 0) {
      await this.appendLedger(saved.id, 'ProcessWorkflowInstance', events[0].eventType, events[0].id, ctx, {
        stageDefinitionId: dto.stageDefinitionId,
        gateDefinitionId: dto.gateDefinitionId,
        signatureMethod: dto.signatureMethod,
        challengeEventId: dto.challengeEventId,
        remarks: dto.remarks ?? null,
      });
    }

    return saved;
  }

  async rejectGate(instanceId: string, dto: RejectGateDto): Promise<ProcessWorkflowInstance> {
    const ctx = this.buildCtx(dto.deviceOccurredAt);

    const instance = await this.instanceRepo.findById(this.tenantId, instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);

    const version = await this.versionRepo.findById(this.tenantId, instance.definitionVersionId);
    if (!version) throw new NotFoundException('Definition version not found');

    const auditLedgerRowId = uuidv4();

    const { instance: updated, events } = this.engine.rejectGate({
      instance,
      stageId: dto.stageDefinitionId,
      gateId: dto.gateDefinitionId,
      reason: dto.reason,
      auditLedgerRowId,
      definitionVersion: version,
      ctx,
    });

    const saved = await this.instanceRepo.save(updated);

    if (events.length > 0) {
      await this.appendLedger(saved.id, 'ProcessWorkflowInstance', events[0].eventType, events[0].id, ctx, {
        stageDefinitionId: dto.stageDefinitionId,
        gateDefinitionId: dto.gateDefinitionId,
        reason: dto.reason,
      });
    }

    return saved;
  }

  async recordEvidence(instanceId: string, dto: RecordEvidenceDto): Promise<ProcessWorkflowInstance> {
    const ctx = this.buildCtx(dto.deviceOccurredAt);

    const existing = await this.evidenceRepo.findByIdempotencyKey(this.tenantId, dto.idempotencyKey);
    if (existing) {
      const instance = await this.instanceRepo.findById(this.tenantId, instanceId);
      return instance!;
    }

    const instance = await this.instanceRepo.findById(this.tenantId, instanceId);
    if (!instance) throw new NotFoundException(`Instance ${instanceId} not found`);

    const version = await this.versionRepo.findById(this.tenantId, instance.definitionVersionId);
    if (!version) throw new NotFoundException('Definition version not found');

    const evidenceId = uuidv4();
    const evidenceRecord = await this.evidenceRepo.save({
      id: evidenceId,
      tenantId: this.tenantId,
      instanceId,
      stageDefinitionId: dto.stageDefinitionId,
      blobKey: dto.blobKey,
      blobSha256: dto.blobSha256,
      mimeType: dto.mimeType,
      sizeBytes: dto.sizeBytes,
      uploadedBy: this.actorId,
      uploadedAt: ctx.trustedOccurredAt,
      idempotencyKey: dto.idempotencyKey,
    });

    const { instance: updated, events } = this.engine.recordEvidence({
      instance,
      stageId: dto.stageDefinitionId,
      evidenceRecordId: evidenceRecord.id,
      blobSha256: dto.blobSha256,
      mimeType: dto.mimeType,
      sizeBytes: dto.sizeBytes,
      ctx,
    });

    const saved = await this.instanceRepo.save(updated);

    if (events.length > 0) {
      await this.appendLedger(saved.id, 'ProcessWorkflowInstance', events[0].eventType, events[0].id, ctx, {
        stageDefinitionId: dto.stageDefinitionId,
        evidenceRecordId: evidenceRecord.id,
        blobSha256: dto.blobSha256,
        mimeType: dto.mimeType,
      });
    }

    return saved;
  }
}
