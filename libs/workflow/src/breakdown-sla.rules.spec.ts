import { describe, expect, it } from 'vitest';
import { BreakdownSlaTarget, VersionConflictError, WorkOrderPriority } from '@aiopsxpert/domain';
import { evaluateBreakdownSla, reviseBreakdownSlaTargets } from './breakdown-sla.rules';

const TENANT = 'tenant_a';
const REPORTED_AT = at('08:00:00');

function at(utcTime: string): Date {
  return new Date(`2026-12-22T${utcTime}.000Z`);
}

function target(overrides: Partial<BreakdownSlaTarget> = {}): BreakdownSlaTarget {
  return {
    id: 'target_high',
    tenantId: TENANT,
    priority: WorkOrderPriority.High,
    responseMinutes: 15,
    repairMinutes: 60,
    version: 1,
    ...overrides
  };
}

describe('Breakdown SLA evaluation', () => {
  it('#90 TC1 response is late only after the target, to the second', () => {
    const now = at('08:30:00');

    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT, startedAt: at('08:15:00') }, target(), now)).toEqual({
      responseExceeded: false,
      repairExceeded: false,
      pastSla: false
    });
    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT, startedAt: at('08:15:01') }, target(), now)).toEqual({
      responseExceeded: true,
      repairExceeded: false,
      pastSla: true
    });

    const oneMillisecondLate = new Date(at('08:15:00').getTime() + 1);
    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT, startedAt: oneMillisecondLate }, target(), now).responseExceeded).toBe(true);
  });

  it('#90 TC2 a breakdown nobody has started is late once the response target passes', () => {
    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT }, target(), at('08:15:00')).pastSla).toBe(false);
    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT }, target(), at('08:20:00'))).toEqual({
      responseExceeded: true,
      repairExceeded: false,
      pastSla: true
    });
  });

  it('#90 a time stored as null counts as not happened yet', () => {
    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT, startedAt: null, resolvedAt: null }, target(), at('08:20:00'))).toEqual({
      responseExceeded: true,
      repairExceeded: false,
      pastSla: true
    });
  });

  it('#90 TC3 repair is measured from start to resolution, or to now while open', () => {
    const startedAtOnce = { reportedAt: REPORTED_AT, startedAt: REPORTED_AT };
    const now = at('09:01:00');

    expect(evaluateBreakdownSla(startedAtOnce, target(), now)).toEqual({
      responseExceeded: false,
      repairExceeded: true,
      pastSla: true
    });
    expect(evaluateBreakdownSla({ ...startedAtOnce, resolvedAt: at('08:59:00') }, target(), now)).toEqual({
      responseExceeded: false,
      repairExceeded: false,
      pastSla: false
    });
  });

  it('#90 TC4 no target means never past SLA', () => {
    expect(evaluateBreakdownSla({ reportedAt: REPORTED_AT }, undefined, at('23:59:59'))).toEqual({
      responseExceeded: false,
      repairExceeded: false,
      pastSla: false
    });
  });
});

describe('Breakdown SLA target revisions', () => {
  const highPriorityEdit = { priority: WorkOrderPriority.High, responseMinutes: 10, repairMinutes: 45 };
  const firstLowTarget = { priority: WorkOrderPriority.Low, responseMinutes: 240, repairMinutes: 1440 };

  it('#90 TC5 stale edits to SLA targets are refused', () => {
    const current = target({ version: 2 });

    expect(() => reviseBreakdownSlaTargets(TENANT, [current], [{ ...highPriorityEdit, expectedVersion: 1 }])).toThrow(VersionConflictError);
    expect(reviseBreakdownSlaTargets(TENANT, [current], [{ ...highPriorityEdit, expectedVersion: 2 }])).toEqual([
      { id: current.id, tenantId: TENANT, ...highPriorityEdit, version: 3 }
    ]);
  });

  it('#90 TC5 the first target for a priority starts at version 1', () => {
    const [created] = reviseBreakdownSlaTargets(TENANT, [target()], [firstLowTarget]);

    expect(created).toEqual({ id: expect.any(String), tenantId: TENANT, ...firstLowTarget, version: 1 });
  });

  it('#90 an edit that disagrees on whether the target exists is refused', () => {
    expect(() => reviseBreakdownSlaTargets(TENANT, [target()], [highPriorityEdit])).toThrow(VersionConflictError);
    expect(() => reviseBreakdownSlaTargets(TENANT, [], [{ ...highPriorityEdit, expectedVersion: 1 }])).toThrow(VersionConflictError);
  });

  it('#90 one stale edit refuses the whole set, and the error names its priority', () => {
    const changes = [firstLowTarget, { ...highPriorityEdit, expectedVersion: 1 }];

    expect(() => reviseBreakdownSlaTargets(TENANT, [target({ version: 2 })], changes)).toThrow('high');
  });
});
