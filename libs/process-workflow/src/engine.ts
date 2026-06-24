import { createId } from '@aiopsxpert/utils';
import {
  ProcessWorkflowDefinitionVersion,
  ProcessWorkflowInstance,
  ProcessWorkflowStatus,
  StageDefinition,
  StageInstance,
  GateInstance,
  ObservabilityContext,
  ChecklistResponse,
} from '@aiopsxpert/domain';
import {
  DomainEvent,
  RegulatedEventType,
  ProcessWorkflowInstanceStartedPayload,
  StageAdvancedPayload,
  GateApprovedPayload,
  GateRejectedPayload,
  EvidenceRecordedPayload,
  ChecklistItemRespondedPayload,
} from '@aiopsxpert/event-bus';
import { SignatureChallenge, SignatureCompletion } from '@aiopsxpert/esignature';
import {
  StageNotFoundError,
  GateNotFoundError,
  StageNotActiveError,
  GateAlreadyApprovedError,
  GatesPendingError,
  ChecklistIncompleteError,
  InstanceNotActiveError,
  WitnessRequiredError,
} from './errors';

// ── Input / Result types ─────────────────────────────────────────────────────

export interface StartInstanceInput {
  tenantId: string;
  definitionVersion: ProcessWorkflowDefinitionVersion;
  topologyNodeId?: string;
  assetId?: string;
  batchId?: string;
  ctx: ObservabilityContext;
}

export interface StartInstanceResult {
  instance: ProcessWorkflowInstance;
  events: DomainEvent<ProcessWorkflowInstanceStartedPayload>[];
}

export interface AdvanceStageInput {
  instance: ProcessWorkflowInstance;
  fromStageId: string;
  definitionVersion: ProcessWorkflowDefinitionVersion;
  ctx: ObservabilityContext;
}

export interface AdvanceStageResult {
  instance: ProcessWorkflowInstance;
  events: DomainEvent<StageAdvancedPayload>[];
}

export interface SignGateInput {
  instance: ProcessWorkflowInstance;
  stageId: string;
  gateId: string;
  challenge: SignatureChallenge;
  completion: SignatureCompletion;
  auditLedgerRowId: string;
  definitionVersion: ProcessWorkflowDefinitionVersion;
  ctx: ObservabilityContext;
}

export interface SignGateResult {
  instance: ProcessWorkflowInstance;
  approvalEventId: string;
  events: DomainEvent<GateApprovedPayload>[];
}

export interface RejectGateInput {
  instance: ProcessWorkflowInstance;
  stageId: string;
  gateId: string;
  reason: string;
  auditLedgerRowId: string;
  definitionVersion: ProcessWorkflowDefinitionVersion;
  ctx: ObservabilityContext;
}

export interface RejectGateResult {
  instance: ProcessWorkflowInstance;
  events: DomainEvent<GateRejectedPayload>[];
}

export interface RecordEvidenceInput {
  instance: ProcessWorkflowInstance;
  stageId: string;
  evidenceRecordId: string;
  blobSha256: string;
  mimeType: string;
  sizeBytes: number;
  ctx: ObservabilityContext;
}

export interface RecordEvidenceResult {
  instance: ProcessWorkflowInstance;
  events: DomainEvent<EvidenceRecordedPayload>[];
}

export interface RespondChecklistInput {
  instance: ProcessWorkflowInstance;
  stageId: string;
  itemId: string;
  response: string | boolean | number;
  ctx: ObservabilityContext;
}

export interface RespondChecklistResult {
  instance: ProcessWorkflowInstance;
  events: DomainEvent<ChecklistItemRespondedPayload>[];
}

// ── Engine ───────────────────────────────────────────────────────────────────

/**
 * Pure, stateless process-workflow engine.
 *
 * All methods accept the current aggregate state and return a new state +
 * domain events. No I/O. The application service layer is responsible for
 * persisting the returned state and events.
 *
 * Hard invariants (ADR-0001):
 * - Server time is the legal record time. trustedOccurredAt comes from ctx.
 * - Events carry all five ADR-0007 trace fields.
 * - identity verification (challenge/completion) is separate from approval.
 * - requiresWitness gates throw WitnessRequiredError (Sprint 8 must handle).
 * - replayAggregate is deterministic: same events → same instance state.
 */
export class ProcessWorkflowEngine {
  startInstance(input: StartInstanceInput): StartInstanceResult {
    const { tenantId, definitionVersion, topologyNodeId, assetId, batchId, ctx } = input;

    const sortedStages = [...definitionVersion.stages].sort(
      (a, b) => a.sequenceOrder - b.sequenceOrder,
    );

    if (sortedStages.length === 0) {
      throw new Error('Definition version has no stages');
    }

    const firstStage = sortedStages[0];
    const stageInstances: StageInstance[] = sortedStages.map((s, idx) => ({
      stageDefinitionId: s.id,
      status: idx === 0 ? 'in_progress' : 'pending',
      startedAt: idx === 0 ? ctx.trustedOccurredAt : undefined,
      checklistResponses: [],
      gates: s.gates.map((g) => ({
        gateDefinitionId: g.id,
        status: 'pending' as const,
      })),
      evidenceRecordIds: [],
    }));

    const instanceId = createId('pwi');

    const instance: ProcessWorkflowInstance = {
      id: instanceId,
      tenantId,
      definitionVersionId: definitionVersion.id,
      topologyNodeId,
      assetId,
      batchId,
      status: 'in_progress',
      startedBy: ctx.actorId,
      startedAt: ctx.trustedOccurredAt,
      currentStageId: firstStage.id,
      stages: stageInstances,
      createdAt: ctx.trustedOccurredAt,
      updatedAt: ctx.trustedOccurredAt,
    };

    const event = this.makeEvent<ProcessWorkflowInstanceStartedPayload>({
      tenantId,
      eventType: RegulatedEventType.ProcessWorkflowInstanceStarted,
      causationId: ctx.requestId ?? ctx.correlationId,
      ctx,
      payload: {
        instanceId,
        definitionVersionId: definitionVersion.id,
        topologyNodeId,
        assetId,
        batchId,
        startedBy: ctx.actorId,
        firstStageId: firstStage.id,
      },
    });

    return { instance, events: [event] };
  }

  advanceStage(input: AdvanceStageInput): AdvanceStageResult {
    const { instance, fromStageId, definitionVersion, ctx } = input;

    this.assertInstanceActive(instance);

    const stageInstance = instance.stages.find((s) => s.stageDefinitionId === fromStageId);
    if (!stageInstance) throw new StageNotFoundError(fromStageId);
    if (stageInstance.status !== 'in_progress') throw new StageNotActiveError(fromStageId, stageInstance.status);

    // Verify all gates approved
    const pendingGates = stageInstance.gates
      .filter((g) => g.status !== 'approved')
      .map((g) => g.gateDefinitionId);
    if (pendingGates.length > 0) throw new GatesPendingError(fromStageId, pendingGates);

    // Verify all required checklist items answered
    const stageDef = definitionVersion.stages.find((s) => s.id === fromStageId);
    if (!stageDef) throw new StageNotFoundError(fromStageId);
    const missingItems = stageDef.checklistItems
      .filter((item) => item.isRequired)
      .filter(
        (item) =>
          !stageInstance.checklistResponses.some((r) => r.itemDefinitionId === item.id),
      )
      .map((item) => item.id);
    if (missingItems.length > 0) throw new ChecklistIncompleteError(fromStageId, missingItems);

    // Find next stage
    const sortedStages = [...definitionVersion.stages].sort(
      (a, b) => a.sequenceOrder - b.sequenceOrder,
    );
    const currentIdx = sortedStages.findIndex((s) => s.id === fromStageId);
    const nextStageDef: StageDefinition | undefined = sortedStages[currentIdx + 1];

    const updatedStages = instance.stages.map((s) => {
      if (s.stageDefinitionId === fromStageId) {
        return { ...s, status: 'completed' as const, completedAt: ctx.trustedOccurredAt };
      }
      if (nextStageDef && s.stageDefinitionId === nextStageDef.id) {
        return { ...s, status: 'in_progress' as const, startedAt: ctx.trustedOccurredAt };
      }
      return s;
    });

    const newStatus: ProcessWorkflowStatus = nextStageDef ? 'in_progress' : 'completed';

    const updatedInstance: ProcessWorkflowInstance = {
      ...instance,
      stages: updatedStages,
      status: newStatus,
      currentStageId: nextStageDef?.id ?? undefined,
      completedAt: newStatus === 'completed' ? ctx.trustedOccurredAt : undefined,
      updatedAt: ctx.trustedOccurredAt,
    };

    const event = this.makeEvent<StageAdvancedPayload>({
      tenantId: instance.tenantId,
      eventType: RegulatedEventType.StageAdvanced,
      causationId: ctx.requestId ?? ctx.correlationId,
      ctx,
      payload: {
        instanceId: instance.id,
        fromStageId,
        toStageId: nextStageDef?.id,
        advancedBy: ctx.actorId,
        instanceStatus: newStatus,
      },
    });

    return { instance: updatedInstance, events: [event] };
  }

  signGate(input: SignGateInput): SignGateResult {
    const { instance, stageId, gateId, challenge, completion, auditLedgerRowId, definitionVersion, ctx } = input;

    this.assertInstanceActive(instance);

    const stageInstance = instance.stages.find((s) => s.stageDefinitionId === stageId);
    if (!stageInstance) throw new StageNotFoundError(stageId);
    if (stageInstance.status !== 'in_progress') throw new StageNotActiveError(stageId, stageInstance.status);

    const gateInstance = stageInstance.gates.find((g) => g.gateDefinitionId === gateId);
    if (!gateInstance) throw new GateNotFoundError(gateId, stageId);
    if (gateInstance.status === 'approved') throw new GateAlreadyApprovedError(gateId);

    const gateDef = definitionVersion.stages
      .find((s) => s.id === stageId)
      ?.gates.find((g) => g.id === gateId);

    if (gateDef?.requiresWitness) {
      throw new WitnessRequiredError(gateId);
    }

    const updatedGate: GateInstance = {
      ...gateInstance,
      status: 'approved' as const,
      approvedBy: ctx.actorId,
      approvedAt: ctx.trustedOccurredAt,
      approvalAuditRowId: auditLedgerRowId,
    };

    const updatedStages = instance.stages.map((s) => {
      if (s.stageDefinitionId !== stageId) return s;
      return {
        ...s,
        gates: s.gates.map((g) => (g.gateDefinitionId === gateId ? updatedGate : g)),
      };
    });

    const updatedInstance: ProcessWorkflowInstance = {
      ...instance,
      stages: updatedStages,
      updatedAt: ctx.trustedOccurredAt,
    };

    const approvalEventId = createId('devt');

    const event = this.makeEventWithId<GateApprovedPayload>({
      id: approvalEventId,
      tenantId: instance.tenantId,
      eventType: RegulatedEventType.GateApproved,
      causationId: completion.challengeId,
      ctx,
      payload: {
        instanceId: instance.id,
        stageId,
        gateId,
        approvedBy: ctx.actorId,
        signatureCompletedEventId: completion.challengeId,
        auditLedgerRowId,
      },
    });

    return { instance: updatedInstance, approvalEventId, events: [event] };
  }

  rejectGate(input: RejectGateInput): RejectGateResult {
    const { instance, stageId, gateId, reason, auditLedgerRowId, ctx } = input;

    this.assertInstanceActive(instance);

    const stageInstance = instance.stages.find((s) => s.stageDefinitionId === stageId);
    if (!stageInstance) throw new StageNotFoundError(stageId);
    if (stageInstance.status !== 'in_progress') throw new StageNotActiveError(stageId, stageInstance.status);

    const gateInstance = stageInstance.gates.find((g) => g.gateDefinitionId === gateId);
    if (!gateInstance) throw new GateNotFoundError(gateId, stageId);

    const updatedGate: GateInstance = {
      ...gateInstance,
      status: 'rejected' as const,
      rejectedBy: ctx.actorId,
      rejectedAt: ctx.trustedOccurredAt,
      rejectionReason: reason,
    };

    const updatedStages = instance.stages.map((s) => {
      if (s.stageDefinitionId !== stageId) return s;
      return {
        ...s,
        status: 'rejected' as const,
        gates: s.gates.map((g) => (g.gateDefinitionId === gateId ? updatedGate : g)),
      };
    });

    const updatedInstance: ProcessWorkflowInstance = {
      ...instance,
      stages: updatedStages,
      status: 'rejected' as const,
      updatedAt: ctx.trustedOccurredAt,
    };

    const event = this.makeEvent<GateRejectedPayload>({
      tenantId: instance.tenantId,
      eventType: RegulatedEventType.GateRejected,
      causationId: ctx.requestId ?? ctx.correlationId,
      ctx,
      payload: {
        instanceId: instance.id,
        stageId,
        gateId,
        rejectedBy: ctx.actorId,
        reason,
        auditLedgerRowId,
      },
    });

    return { instance: updatedInstance, events: [event] };
  }

  recordEvidence(input: RecordEvidenceInput): RecordEvidenceResult {
    const { instance, stageId, evidenceRecordId, blobSha256, mimeType, sizeBytes, ctx } = input;

    this.assertInstanceActive(instance);

    const stageInstance = instance.stages.find((s) => s.stageDefinitionId === stageId);
    if (!stageInstance) throw new StageNotFoundError(stageId);

    const updatedStages = instance.stages.map((s) => {
      if (s.stageDefinitionId !== stageId) return s;
      return {
        ...s,
        evidenceRecordIds: [...s.evidenceRecordIds, evidenceRecordId],
      };
    });

    const updatedInstance: ProcessWorkflowInstance = {
      ...instance,
      stages: updatedStages,
      updatedAt: ctx.trustedOccurredAt,
    };

    const event = this.makeEvent<EvidenceRecordedPayload>({
      tenantId: instance.tenantId,
      eventType: RegulatedEventType.EvidenceRecorded,
      causationId: ctx.requestId ?? ctx.correlationId,
      ctx,
      payload: {
        instanceId: instance.id,
        stageId,
        evidenceRecordId,
        blobSha256,
        mimeType,
        sizeBytes,
        uploadedBy: ctx.actorId,
      },
    });

    return { instance: updatedInstance, events: [event] };
  }

  respondChecklist(input: RespondChecklistInput): RespondChecklistResult {
    const { instance, stageId, itemId, response, ctx } = input;

    this.assertInstanceActive(instance);

    const stageInstance = instance.stages.find((s) => s.stageDefinitionId === stageId);
    if (!stageInstance) throw new StageNotFoundError(stageId);

    const checklistResponse: ChecklistResponse = {
      itemDefinitionId: itemId,
      response,
      respondedBy: ctx.actorId,
      respondedAt: ctx.trustedOccurredAt,
    };

    const updatedStages = instance.stages.map((s) => {
      if (s.stageDefinitionId !== stageId) return s;
      const existingIdx = s.checklistResponses.findIndex((r) => r.itemDefinitionId === itemId);
      const updated = existingIdx >= 0
        ? s.checklistResponses.map((r, i) => (i === existingIdx ? checklistResponse : r))
        : [...s.checklistResponses, checklistResponse];
      return { ...s, checklistResponses: updated };
    });

    const updatedInstance: ProcessWorkflowInstance = {
      ...instance,
      stages: updatedStages,
      updatedAt: ctx.trustedOccurredAt,
    };

    const event = this.makeEvent<ChecklistItemRespondedPayload>({
      tenantId: instance.tenantId,
      eventType: RegulatedEventType.ChecklistItemResponded,
      causationId: ctx.requestId ?? ctx.correlationId,
      ctx,
      payload: {
        instanceId: instance.id,
        stageId,
        itemId,
        respondedBy: ctx.actorId,
      },
    });

    return { instance: updatedInstance, events: [event] };
  }

  /**
   * Replay a list of domain events against a definition version to reconstruct
   * the aggregate state deterministically.
   *
   * Happy-path replay only in Sprint 7.
   * For every ordering of the same event set, returns identical instance state.
   */
  replayAggregate(
    events: DomainEvent[],
    definitionVersion: ProcessWorkflowDefinitionVersion,
  ): ProcessWorkflowInstance {
    let instance: ProcessWorkflowInstance | null = null;

    const sorted = [...events].sort(
      (a, b) => a.trustedOccurredAt.getTime() - b.trustedOccurredAt.getTime(),
    );

    for (const event of sorted) {
      instance = this.applyEvent(instance, event, definitionVersion);
    }

    if (!instance) {
      throw new Error('replayAggregate: no ProcessWorkflowInstanceStarted event found');
    }

    return instance;
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  private assertInstanceActive(instance: ProcessWorkflowInstance): void {
    if (instance.status !== 'in_progress') {
      throw new InstanceNotActiveError(instance.id, instance.status);
    }
  }

  private applyEvent(
    instance: ProcessWorkflowInstance | null,
    event: DomainEvent,
    definitionVersion: ProcessWorkflowDefinitionVersion,
  ): ProcessWorkflowInstance {
    switch (event.eventType) {
      case RegulatedEventType.ProcessWorkflowInstanceStarted: {
        const p = event.payload as unknown as ProcessWorkflowInstanceStartedPayload;
        const sortedStages = [...definitionVersion.stages].sort(
          (a, b) => a.sequenceOrder - b.sequenceOrder,
        );
        return {
          id: p.instanceId,
          tenantId: event.tenantId,
          definitionVersionId: p.definitionVersionId,
          topologyNodeId: p.topologyNodeId,
          assetId: p.assetId,
          batchId: p.batchId,
          status: 'in_progress',
          startedBy: p.startedBy,
          startedAt: event.trustedOccurredAt,
          currentStageId: p.firstStageId,
          stages: sortedStages.map((s, idx) => ({
            stageDefinitionId: s.id,
            status: idx === 0 ? 'in_progress' : 'pending',
            startedAt: idx === 0 ? event.trustedOccurredAt : undefined,
            checklistResponses: [],
            gates: s.gates.map((g) => ({ gateDefinitionId: g.id, status: 'pending' as const })),
            evidenceRecordIds: [],
          })),
          createdAt: event.trustedOccurredAt,
          updatedAt: event.trustedOccurredAt,
        };
      }

      case RegulatedEventType.GateApproved: {
        if (!instance) return instance!;
        const p = event.payload as unknown as GateApprovedPayload;
        return {
          ...instance,
          updatedAt: event.trustedOccurredAt,
          stages: instance.stages.map((s) => {
            if (s.stageDefinitionId !== p.stageId) return s;
            return {
              ...s,
              gates: s.gates.map((g) =>
                g.gateDefinitionId === p.gateId
                  ? {
                      ...g,
                      status: 'approved' as const,
                      approvedBy: p.approvedBy,
                      approvedAt: event.trustedOccurredAt,
                      approvalAuditRowId: p.auditLedgerRowId,
                    }
                  : g,
              ),
            };
          }),
        };
      }

      case RegulatedEventType.GateRejected: {
        if (!instance) return instance!;
        const p = event.payload as unknown as GateRejectedPayload;
        return {
          ...instance,
          status: 'rejected' as const,
          updatedAt: event.trustedOccurredAt,
          stages: instance.stages.map((s) => {
            if (s.stageDefinitionId !== p.stageId) return s;
            return {
              ...s,
              status: 'rejected' as const,
              gates: s.gates.map((g) =>
                g.gateDefinitionId === p.gateId
                  ? {
                      ...g,
                      status: 'rejected' as const,
                      rejectedBy: p.rejectedBy,
                      rejectedAt: event.trustedOccurredAt,
                      rejectionReason: p.reason,
                    }
                  : g,
              ),
            };
          }),
        };
      }

      case RegulatedEventType.StageAdvanced: {
        if (!instance) return instance!;
        const p = event.payload as unknown as StageAdvancedPayload;
        return {
          ...instance,
          status: p.instanceStatus as ProcessWorkflowStatus,
          currentStageId: p.toStageId ?? undefined,
          completedAt: p.instanceStatus === 'completed' ? event.trustedOccurredAt : instance.completedAt,
          updatedAt: event.trustedOccurredAt,
          stages: instance.stages.map((s) => {
            if (s.stageDefinitionId === p.fromStageId) {
              return { ...s, status: 'completed' as const, completedAt: event.trustedOccurredAt };
            }
            if (p.toStageId && s.stageDefinitionId === p.toStageId) {
              return { ...s, status: 'in_progress' as const, startedAt: event.trustedOccurredAt };
            }
            return s;
          }),
        };
      }

      case RegulatedEventType.EvidenceRecorded: {
        if (!instance) return instance!;
        const p = event.payload as unknown as EvidenceRecordedPayload;
        return {
          ...instance,
          updatedAt: event.trustedOccurredAt,
          stages: instance.stages.map((s) => {
            if (s.stageDefinitionId !== p.stageId) return s;
            return {
              ...s,
              evidenceRecordIds: [...s.evidenceRecordIds, p.evidenceRecordId],
            };
          }),
        };
      }

      case RegulatedEventType.ChecklistItemResponded: {
        if (!instance) return instance!;
        const p = event.payload as unknown as ChecklistItemRespondedPayload;
        return {
          ...instance,
          updatedAt: event.trustedOccurredAt,
          stages: instance.stages.map((s) => {
            if (s.stageDefinitionId !== p.stageId) return s;
            return {
              ...s,
              checklistResponses: [
                ...s.checklistResponses.filter((r) => r.itemDefinitionId !== p.itemId),
                {
                  itemDefinitionId: p.itemId,
                  response: '',        // response value not replayed (payload omits it by design)
                  respondedBy: p.respondedBy,
                  respondedAt: event.trustedOccurredAt,
                },
              ],
            };
          }),
        };
      }

      default:
        return instance ?? (null as unknown as ProcessWorkflowInstance);
    }
  }

  private makeEvent<T>(opts: {
    tenantId: string;
    eventType: string;
    causationId: string;
    ctx: ObservabilityContext;
    payload: T;
  }): DomainEvent<T> {
    return this.makeEventWithId({ ...opts, id: createId('devt') });
  }

  private makeEventWithId<T>(opts: {
    id: string;
    tenantId: string;
    eventType: string;
    causationId: string;
    ctx: ObservabilityContext;
    payload: T;
  }): DomainEvent<T> {
    return {
      id: opts.id,
      tenantId: opts.tenantId,
      eventType: opts.eventType,
      sourceModule: 'process-workflow',
      sourceActor: opts.ctx.actorId,
      causationId: opts.causationId,
      correlationId: opts.ctx.correlationId,
      requestId: opts.ctx.requestId,
      traceId: opts.ctx.traceId,
      trustedOccurredAt: opts.ctx.trustedOccurredAt,
      deviceOccurredAt: opts.ctx.deviceOccurredAt,
      payload: opts.payload,
      eventVersion: '1.0.0',
    };
  }
}
