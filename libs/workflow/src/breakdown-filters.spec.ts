import { BreakdownFact, WorkOrderPriority, WorkOrderStatus } from '@aiopsxpert/domain';
import { describe, it, expect } from 'vitest';
import { BreakdownFilters, classifyBreakdowns, filterBreakdowns } from './index';

const at = (time: string) => new Date(`2026-03-10T${time}:00Z`);

const breakdown = (changes: Partial<BreakdownFact>): BreakdownFact => ({
  workOrderId: 'wo-1',
  siteId: 'site-1',
  priority: WorkOrderPriority.High,
  status: WorkOrderStatus.Created,
  reportedAt: at('08:00'),
  assets: [],
  assignments: [],
  ...changes,
});

const NO_FILTERS: BreakdownFilters = {
  assetIds: [],
  assetCategoryIds: [],
  breakdownReasonIds: [],
  technicianUserIds: [],
  priorities: [],
  statuses: [],
};

function idsPassing(facts: BreakdownFact[], filters: Partial<BreakdownFilters>): string[] {
  const passing = filterBreakdowns(classifyBreakdowns(facts), { ...NO_FILTERS, ...filters });
  return passing.map((passed) => passed.workOrderId);
}

describe('Breakdown classification and filters (#98)', () => {
  it('#98 TC1 draft and cancelled breakdowns are left out, the others are open or resolved', () => {
    const everyStatus = Object.values(WorkOrderStatus).map((status) => breakdown({ workOrderId: status, status }));

    const stateByStatus = classifyBreakdowns(everyStatus).map(({ status, state }) => [status, state]);

    expect(Object.fromEntries(stateByStatus)).toEqual({
      created: 'open',
      assigned: 'open',
      in_progress: 'open',
      paused: 'open',
      reopened: 'open',
      completed: 'resolved',
      approved: 'resolved',
    });
  });

  it('#98 TC1 a reopened breakdown is open even with an old completion time', () => {
    const [reopened] = classifyBreakdowns([breakdown({ status: WorkOrderStatus.Reopened, resolvedAt: at('09:00') })]);

    expect(reopened.state).toBe('open');
  });

  it('#98 TC2 the technician is the latest person assigned', () => {
    const assignments = [
      { userId: 'u1', assignedAt: at('08:00') },
      { userId: 'u2', assignedAt: at('09:00') },
      { userId: 'u1', assignedAt: at('08:30') },
    ];

    const [assigned, unassigned] = classifyBreakdowns([breakdown({ assignments }), breakdown({ assignments: [] })]);

    expect(assigned.technicianUserId).toBe('u2');
    expect(unassigned.technicianUserId).toBeUndefined();
  });

  it('#98 TC2 the technician does not depend on the order of assignments made at the same time', () => {
    const first = { userId: 'u1', assignedAt: at('09:00') };
    const second = { userId: 'u2', assignedAt: at('09:00') };

    const classified = classifyBreakdowns([
      breakdown({ assignments: [first, second] }),
      breakdown({ assignments: [second, first] }),
    ]);

    expect(classified.map((each) => each.technicianUserId)).toEqual(['u2', 'u2']);
  });

  it('#98 TC3 values in one filter widen, separate filters narrow', () => {
    const inCategory = (assetCategoryId: string) => [{ assetId: 'a1', assetCategoryId }];
    const facts = [
      breakdown({ workOrderId: 'high-c1', priority: WorkOrderPriority.High, assets: inCategory('c1') }),
      breakdown({ workOrderId: 'critical-c1', priority: WorkOrderPriority.Critical, assets: inCategory('c1') }),
      breakdown({ workOrderId: 'low-c1', priority: WorkOrderPriority.Low, assets: inCategory('c1') }),
      breakdown({ workOrderId: 'high-c2', priority: WorkOrderPriority.High, assets: inCategory('c2') }),
    ];

    expect(
      idsPassing(facts, { priorities: [WorkOrderPriority.High, WorkOrderPriority.Critical], assetCategoryIds: ['c1'] }),
    ).toEqual(['high-c1', 'critical-c1']);
  });

  it('#98 TC3 statuses, reasons and technicians narrow the list too', () => {
    const facts = [
      breakdown({
        workOrderId: 'match',
        status: WorkOrderStatus.Paused,
        breakdownReasonId: 'r1',
        assignments: [{ userId: 'u1', assignedAt: at('09:00') }],
      }),
      breakdown({ workOrderId: 'other' }),
    ];

    expect(idsPassing(facts, { statuses: [WorkOrderStatus.Paused] })).toEqual(['match']);
    expect(idsPassing(facts, { breakdownReasonIds: ['r1', 'r2'] })).toEqual(['match']);
    expect(idsPassing(facts, { technicianUserIds: ['u1'] })).toEqual(['match']);
  });

  it('#98 TC4 an empty filter does not hide anything', () => {
    const facts = [breakdown({ workOrderId: 'bare' }), breakdown({ workOrderId: 'with-reason', breakdownReasonId: 'r1' })];

    expect(idsPassing(facts, {})).toEqual(['bare', 'with-reason']);
  });

  it('#98 TC5 a breakdown on several assets matches any of them', () => {
    const assets = [
      { assetId: 'a1', assetCategoryId: 'c1' },
      { assetId: 'a2', assetCategoryId: 'c2' },
    ];

    expect(idsPassing([breakdown({ assets })], { assetIds: ['a2'] })).toEqual(['wo-1']);
    expect(idsPassing([breakdown({ assets })], { assetCategoryIds: ['c2'] })).toEqual(['wo-1']);
    expect(idsPassing([breakdown({ assets })], { assetIds: ['a3'] })).toEqual([]);
  });
});
