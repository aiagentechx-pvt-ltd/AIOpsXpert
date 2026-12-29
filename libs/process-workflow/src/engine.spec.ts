import { describe, it, expect } from 'vitest';
import { ProcessWorkflowEngine } from './engine';
import { lcTabletCompressionV1Seed } from './seed/lc-tablet-compression-v1';
import { ProcessWorkflowDefinitionVersion, ObservabilityContext } from '@aiopsxpert/domain';
import { DomainEvent, RegulatedEventType } from '@aiopsxpert/event-bus';

const TENANT = 'tenant_test_001';
const OPERATOR = 'user_operator_001';
const QA = 'user_qa_001';

const definitionVersion: ProcessWorkflowDefinitionVersion = {
  ...lcTabletCompressionV1Seed,
  tenantId: TENANT,
};

function makeCtx(actorId: string, offsetMs = 0): ObservabilityContext {
  return {
    correlationId: `corr_${Date.now() + offsetMs}`,
    requestId: `req_${Date.now() + offsetMs}`,
    traceId: `trace_${Date.now() + offsetMs}`,
    trustedOccurredAt: new Date(Date.now() + offsetMs),
    actorId,
  };
}

const engine = new ProcessWorkflowEngine();

describe('ProcessWorkflowEngine — happy path', () => {
  it('startInstance creates an instance with first stage in_progress', () => {
    const { instance, events } = engine.startInstance({
      tenantId: TENANT,
      definitionVersion,
      topologyNodeId: 'topo_zone_compr_01',
      assetId: 'asset_tablet_press_01',
      ctx: makeCtx(OPERATOR),
    });

    expect(instance.tenantId).toBe(TENANT);
    expect(instance.status).toBe('in_progress');
    expect(instance.startedBy).toBe(OPERATOR);
    expect(instance.stages).toHaveLength(4);
    expect(instance.stages[0].status).toBe('in_progress');
    expect(instance.stages[1].status).toBe('pending');
    expect(instance.stages[2].status).toBe('pending');
    expect(instance.stages[3].status).toBe('pending');
    expect(instance.currentStageId).toBe('stage_area_cleanliness');

    expect(events).toHaveLength(1);
    expect(events[0].eventType).toBe(RegulatedEventType.ProcessWorkflowInstanceStarted);
    expect(events[0].tenantId).toBe(TENANT);
    expect(events[0].sourceActor).toBe(OPERATOR);
    // All five ADR-0007 trace fields present
    expect(events[0].correlationId).toBeTruthy();
    expect(events[0].requestId).toBeTruthy();
    expect(events[0].traceId).toBeTruthy();
    expect(events[0].tenantId).toBeTruthy();
    expect(events[0].sourceActor).toBeTruthy();
  });

  it('full happy path: start → 4 stages → complete', () => {
    const ctx0 = makeCtx(OPERATOR, 0);
    const { instance: i0 } = engine.startInstance({
      tenantId: TENANT,
      definitionVersion,
      ctx: ctx0,
    });

    // Walk through all 4 stages
    let instance = i0;

    const stages = [...definitionVersion.stages].sort((a, b) => a.sequenceOrder - b.sequenceOrder);

    for (let stageIdx = 0; stageIdx < stages.length; stageIdx++) {
      const stageDef = stages[stageIdx];
      const ctx = makeCtx(stageIdx < 3 ? OPERATOR : QA, (stageIdx + 1) * 60_000);

      // Respond to all required checklist items
      for (const item of stageDef.checklistItems.filter((i) => i.isRequired)) {
        const response = item.responseType === 'yes_no' ? true : item.responseType === 'numeric' ? 42 : 'test-value';
        const r = engine.respondChecklist({
          instance,
          stageId: stageDef.id,
          itemId: item.id,
          response,
          ctx,
        });
        instance = r.instance;
      }

      // Approve the gate (no witness, Sprint 7)
      const gateDef = stageDef.gates[0];
      const gateCtx = makeCtx(stageIdx < 3 ? OPERATOR : QA, (stageIdx + 1) * 60_000 + 1000);
      const { instance: afterSign } = engine.signGate({
        instance,
        stageId: stageDef.id,
        gateId: gateDef.id,
        challenge: {
          id: `chal_${stageIdx}`,
          tenantId: TENANT,
          instanceId: instance.id,
          stageId: stageDef.id,
          gateId: gateDef.id,
          userId: gateCtx.actorId,
          method: '2fa_totp',
          issuedAt: gateCtx.trustedOccurredAt,
          expiresAt: new Date(gateCtx.trustedOccurredAt.getTime() + 300_000),
        },
        completion: {
          challengeId: `chal_${stageIdx}`,
          tenantId: TENANT,
          instanceId: instance.id,
          stageId: stageDef.id,
          gateId: gateDef.id,
          userId: gateCtx.actorId,
          method: '2fa_totp',
          completedAt: gateCtx.trustedOccurredAt,
        },
        auditLedgerRowId: `ledger_${stageIdx}`,
        definitionVersion,
        ctx: gateCtx,
      });
      instance = afterSign;

      // Advance stage
      const advCtx = makeCtx(gateCtx.actorId, (stageIdx + 1) * 60_000 + 2000);
      const { instance: afterAdvance } = engine.advanceStage({
        instance,
        fromStageId: stageDef.id,
        definitionVersion,
        ctx: advCtx,
      });
      instance = afterAdvance;
    }

    expect(instance.status).toBe('completed');
    expect(instance.completedAt).toBeTruthy();
    expect(instance.stages.every((s) => s.status === 'completed')).toBe(true);
    expect(instance.stages.every((s) => s.gates.every((g) => g.status === 'approved'))).toBe(true);
  });

  it('replayAggregate produces identical state as live execution', () => {
    const ctx = makeCtx(OPERATOR, 0);
    const { instance: started, events: startEvents } = engine.startInstance({
      tenantId: TENANT,
      definitionVersion,
      ctx,
    });

    // Sign the first gate
    const stageDef = definitionVersion.stages.find((s) => s.id === 'stage_area_cleanliness')!;
    const gateCtx = makeCtx(OPERATOR, 1000);
    const { instance: signed, events: gateEvents } = engine.signGate({
      instance: started,
      stageId: stageDef.id,
      gateId: stageDef.gates[0].id,
      challenge: {
        id: 'chal_replay',
        tenantId: TENANT,
        instanceId: started.id,
        stageId: stageDef.id,
        gateId: stageDef.gates[0].id,
        userId: OPERATOR,
        method: '2fa_totp',
        issuedAt: gateCtx.trustedOccurredAt,
        expiresAt: new Date(gateCtx.trustedOccurredAt.getTime() + 300_000),
      },
      completion: {
        challengeId: 'chal_replay',
        tenantId: TENANT,
        instanceId: started.id,
        stageId: stageDef.id,
        gateId: stageDef.gates[0].id,
        userId: OPERATOR,
        method: '2fa_totp',
        completedAt: gateCtx.trustedOccurredAt,
      },
      auditLedgerRowId: 'ledger_replay_0',
      definitionVersion,
      ctx: gateCtx,
    });

    // Payload interfaces have no index signature, so they are not assignable to the JsonObject of DomainEvent; a spread copy is.
    const allEvents: DomainEvent[] = [...startEvents, ...gateEvents].map((event) => ({
      ...event,
      payload: { ...event.payload },
    }));

    // Replay produces identical aggregate state
    const replayed = engine.replayAggregate(allEvents, definitionVersion);

    expect(replayed.id).toBe(signed.id);
    expect(replayed.status).toBe(signed.status);
    expect(replayed.currentStageId).toBe(signed.currentStageId);
    expect(replayed.stages[0].gates[0].status).toBe('approved');
    expect(replayed.stages[0].gates[0].approvedBy).toBe(OPERATOR);
  });

  it('rejects gate advance when gates are still pending', () => {
    const { instance } = engine.startInstance({
      tenantId: TENANT,
      definitionVersion,
      ctx: makeCtx(OPERATOR),
    });

    expect(() =>
      engine.advanceStage({
        instance,
        fromStageId: 'stage_area_cleanliness',
        definitionVersion,
        ctx: makeCtx(OPERATOR, 1000),
      }),
    ).toThrow('gates still pending');
  });

  it('rejects signGate on an already-approved gate', () => {
    const ctx0 = makeCtx(OPERATOR);
    const { instance: started } = engine.startInstance({
      tenantId: TENANT,
      definitionVersion,
      ctx: ctx0,
    });

    const stageDef = definitionVersion.stages.find((s) => s.id === 'stage_area_cleanliness')!;
    const signArgs = {
      stageId: stageDef.id,
      gateId: stageDef.gates[0].id,
      challenge: {
        id: 'chal_dup',
        tenantId: TENANT,
        instanceId: started.id,
        stageId: stageDef.id,
        gateId: stageDef.gates[0].id,
        userId: OPERATOR,
        method: '2fa_totp' as const,
        issuedAt: ctx0.trustedOccurredAt,
        expiresAt: new Date(ctx0.trustedOccurredAt.getTime() + 300_000),
      },
      completion: {
        challengeId: 'chal_dup',
        tenantId: TENANT,
        instanceId: started.id,
        stageId: stageDef.id,
        gateId: stageDef.gates[0].id,
        userId: OPERATOR,
        method: '2fa_totp' as const,
        completedAt: ctx0.trustedOccurredAt,
      },
      auditLedgerRowId: 'ledger_dup',
      definitionVersion,
      ctx: ctx0,
    };

    const { instance: signed } = engine.signGate({ instance: started, ...signArgs });

    expect(() => engine.signGate({ instance: signed, ...signArgs })).toThrow('already approved');
  });

  it('all emitted events carry tenantId and all trace fields', () => {
    const ctx = makeCtx(OPERATOR);
    const { events } = engine.startInstance({
      tenantId: TENANT,
      definitionVersion,
      ctx,
    });

    for (const event of events) {
      expect(event.tenantId).toBe(TENANT);
      expect(event.correlationId).toBeTruthy();
      expect(event.sourceActor).toBeTruthy();
      expect(event.trustedOccurredAt).toBeInstanceOf(Date);
      expect(event.sourceModule).toBe('process-workflow');
    }
  });
});
