import { describe, expect, it } from 'vitest';
import { BreakdownReason, ValidationError, WorkOrder, WorkOrderPriority, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';
import { BREAKDOWN_REASON_RECORDED, createBreakdownReason, recordBreakdownReason, reviseBreakdownReason } from './breakdown-reason.rules';
import { VersionConflictError } from './version-conflict.error';

const TENANT = 'tenant_a';

function reason(overrides: Partial<BreakdownReason> = {}): BreakdownReason {
  return { id: 'reason_motor', tenantId: TENANT, name: 'Motor failure', isActive: true, version: 1, ...overrides };
}

function workOrder(overrides: Partial<WorkOrder> = {}): WorkOrder {
  return {
    id: 'wo_1',
    tenantId: TENANT,
    siteId: 'site_1',
    type: WorkOrderType.Breakdown,
    priority: WorkOrderPriority.High,
    status: WorkOrderStatus.InProgress,
    title: 'Loom 4 stopped',
    createdBy: 'supervisor_1',
    createdAt: new Date('2026-12-22T08:00:00.000Z'),
    reassignmentCount: 0,
    progressPercentage: 0,
    version: 5,
    ...overrides
  };
}

describe('Breakdown reason rules', () => {
  it('#81 TC1 a reason name already used by the tenant is refused', () => {
    const existing = [reason()];

    expect(() => createBreakdownReason({ tenantId: TENANT, name: ' motor failure ' }, existing)).toThrow(ValidationError);
    expect(() => createBreakdownReason({ tenantId: TENANT, name: ' motor failure ' }, existing)).toThrow('Motor failure');
    expect(() => createBreakdownReason({ tenantId: TENANT, name: 'MOTOR FAILURE' }, [reason({ isActive: false })])).toThrow(ValidationError);

    const created = createBreakdownReason({ tenantId: TENANT, name: '  Belt snapped ' }, existing);
    expect(created).toMatchObject({ tenantId: TENANT, name: 'Belt snapped', isActive: true, version: 1 });
  });

  it('#81 TC2 a stale edit to a reason is refused', () => {
    const current = reason({ version: 3 });

    expect(() => reviseBreakdownReason(current, { name: 'Motor burnt out', expectedVersion: 2 }, [current])).toThrow(VersionConflictError);

    const revised = reviseBreakdownReason(current, { name: 'Motor burnt out', isActive: false, expectedVersion: 3 }, [current]);
    expect(revised).toMatchObject({ id: current.id, name: 'Motor burnt out', isActive: false, version: 4 });
  });

  it('#81 a rename may change only the case of its own name, but not take another reason’s name', () => {
    const current = reason({ version: 3 });
    const other = reason({ id: 'reason_belt', name: 'Belt snapped' });

    expect(reviseBreakdownReason(current, { name: 'Motor Failure', expectedVersion: 3 }, [current, other]).name).toBe('Motor Failure');
    expect(() => reviseBreakdownReason(current, { name: 'belt snapped', expectedVersion: 3 }, [current, other])).toThrow(ValidationError);
  });

  it('#81 TC3 only breakdowns carry a breakdown reason', () => {
    expect(() => recordBreakdownReason(workOrder({ type: WorkOrderType.Maintenance }), reason(), 'tech_1')).toThrow(ValidationError);
    expect(() => recordBreakdownReason(workOrder({ type: WorkOrderType.Maintenance }), reason(), 'tech_1')).toThrow('breakdown');
  });

  it('#81 TC4 a deactivated reason cannot be picked', () => {
    expect(() => recordBreakdownReason(workOrder(), reason({ isActive: false }), 'tech_1')).toThrow(ValidationError);
    expect(() => recordBreakdownReason(workOrder(), reason({ isActive: false }), 'tech_1')).toThrow('Motor failure');
  });

  it("#81 another tenant's reason cannot be recorded on a work order", () => {
    expect(() => recordBreakdownReason(workOrder(), reason({ tenantId: 'tenant_b' }), 'tech_1')).toThrow(ValidationError);
    expect(() => recordBreakdownReason(workOrder(), reason({ tenantId: 'tenant_b' }), 'tech_1')).toThrow('reason_motor');
  });

  it('#81 TC5 recording a reason is kept in the work-order history', () => {
    const before = workOrder({ breakdownReasonId: 'reason_old' });

    const { workOrder: after, history } = recordBreakdownReason(before, reason(), 'tech_1');

    expect(after.breakdownReasonId).toBe('reason_motor');
    expect(after.version).toBe(before.version + 1);
    expect(history).toMatchObject({
      tenantId: TENANT,
      workOrderId: before.id,
      eventType: BREAKDOWN_REASON_RECORDED,
      fromUserId: 'tech_1',
      metadata: { previousBreakdownReasonId: 'reason_old', breakdownReasonId: 'reason_motor' }
    });
    expect(recordBreakdownReason(workOrder(), reason(), 'tech_1').history.metadata.previousBreakdownReasonId).toBeNull();
  });
});
