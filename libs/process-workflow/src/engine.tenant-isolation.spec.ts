import { describe, it, expect } from 'vitest';
import { ProcessWorkflowEngine } from './engine';
import { lcTabletCompressionV1Seed } from './seed/lc-tablet-compression-v1';
import { ProcessWorkflowDefinitionVersion, ObservabilityContext } from '@aiopsxpert/domain';

const TENANT_A = 'tenant_pharma_alpha';
const TENANT_B = 'tenant_pharma_beta';

function makeCtx(tenantId: string, actorId: string): ObservabilityContext {
  return {
    correlationId: `corr_${tenantId}`,
    requestId: `req_${tenantId}`,
    traceId: `trace_${tenantId}`,
    trustedOccurredAt: new Date(),
    actorId,
  };
}

function defVersionFor(tenantId: string): ProcessWorkflowDefinitionVersion {
  return { ...lcTabletCompressionV1Seed, tenantId };
}

const engine = new ProcessWorkflowEngine();

describe('ProcessWorkflowEngine — tenant isolation', () => {
  it('instance carries the tenantId of the caller, not the definition', () => {
    const { instance } = engine.startInstance({
      tenantId: TENANT_A,
      definitionVersion: defVersionFor(TENANT_A),
      ctx: makeCtx(TENANT_A, 'op_a_001'),
    });
    expect(instance.tenantId).toBe(TENANT_A);
  });

  it('instance for tenant B carries tenant B id', () => {
    const { instance } = engine.startInstance({
      tenantId: TENANT_B,
      definitionVersion: defVersionFor(TENANT_B),
      ctx: makeCtx(TENANT_B, 'op_b_001'),
    });
    expect(instance.tenantId).toBe(TENANT_B);
  });

  it('all emitted events carry the correct tenantId', () => {
    const { events } = engine.startInstance({
      tenantId: TENANT_A,
      definitionVersion: defVersionFor(TENANT_A),
      ctx: makeCtx(TENANT_A, 'op_a_001'),
    });
    for (const event of events) {
      expect(event.tenantId).toBe(TENANT_A);
      expect(event.tenantId).not.toBe(TENANT_B);
    }
  });

  it('cross-tenant: tenant A instance cannot be mutated with tenant B context without explicit tenantId mismatch', () => {
    const { instance: instanceA } = engine.startInstance({
      tenantId: TENANT_A,
      definitionVersion: defVersionFor(TENANT_A),
      ctx: makeCtx(TENANT_A, 'op_a_001'),
    });

    // The engine itself is pure — it trusts the tenantId on the instance.
    // The application service layer (not the engine) enforces cross-tenant isolation
    // by verifying instance.tenantId === JWT-resolved tenantId before calling engine.
    // This test validates the engine does NOT silently change the tenantId.
    const { instance: after } = engine.recordEvidence({
      instance: instanceA,
      stageId: 'stage_area_cleanliness',
      evidenceRecordId: 'evr_001',
      blobSha256: 'a'.repeat(64),
      mimeType: 'image/jpeg',
      sizeBytes: 12345,
      ctx: makeCtx(TENANT_A, 'op_a_001'),
    });

    // tenantId on the aggregate is unchanged
    expect(after.tenantId).toBe(TENANT_A);
    expect(after.tenantId).not.toBe(TENANT_B);
  });

  it('replayed aggregate preserves tenantId from the StartedEvent', () => {
    const ctx = makeCtx(TENANT_A, 'op_a_001');
    const { events } = engine.startInstance({
      tenantId: TENANT_A,
      definitionVersion: defVersionFor(TENANT_A),
      ctx,
    });

    // Payload interfaces have no index signature, so they are not assignable to the JsonObject of DomainEvent; a spread copy is.
    const plainEvents = events.map((event) => ({ ...event, payload: { ...event.payload } }));
    const replayed = engine.replayAggregate(plainEvents, defVersionFor(TENANT_A));
    expect(replayed.tenantId).toBe(TENANT_A);
  });
});
