import { BreakdownSlaTarget, WorkOrderPriority, WorkOrderStatus } from '@aiopsxpert/domain';
import { describe, it, expect } from 'vitest';
import { ClassifiedBreakdown, summariseBreakdowns } from './index';

const at = (time: string) => new Date(`2026-03-10T${time}Z`);

const NOW = at('10:00:00');

const HIGH_TARGET: BreakdownSlaTarget = {
  id: 'target-1',
  tenantId: 'tenant-1',
  priority: WorkOrderPriority.High,
  responseMinutes: 15,
  repairMinutes: 45,
  version: 1,
};

const openBreakdown = (changes: Partial<ClassifiedBreakdown>): ClassifiedBreakdown => ({
  workOrderId: 'wo-1',
  siteId: 'site-1',
  priority: WorkOrderPriority.High,
  status: WorkOrderStatus.Created,
  state: 'open',
  reportedAt: at('08:00:00'),
  assets: [],
  assignments: [],
  ...changes,
});

const resolvedBreakdown = (changes: Partial<ClassifiedBreakdown>): ClassifiedBreakdown =>
  openBreakdown({ status: WorkOrderStatus.Completed, state: 'resolved', ...changes });

const slowRepair = resolvedBreakdown({
  reportedAt: at('08:00:00'),
  startedAt: at('08:10:00'),
  resolvedAt: at('09:10:00'),
});
const slowResponse = resolvedBreakdown({
  reportedAt: at('08:00:30'),
  startedAt: at('08:20:00'),
  resolvedAt: at('08:50:45'),
});
const notStarted = openBreakdown({ priority: WorkOrderPriority.Low, reportedAt: at('09:00:00') });

const summarise = (breakdowns: ClassifiedBreakdown[]) => summariseBreakdowns(breakdowns, [HIGH_TARGET], NOW);

describe('Breakdown KPIs (#99)', () => {
  it('#99 TC1 the summary matches the hand-worked fixture exactly', () => {
    expect(summarise([slowRepair, slowResponse, notStarted])).toEqual({
      breakdownCount: 3,
      totalDowntimeMinutes: 70 + 50.25 + 60,
      averageDowntimeMinutes: (70 + 50.25 + 60) / 3,
      meanTimeToRespondMinutes: (10 + 19.5) / 2,
      meanTimeToRepairMinutes: (60 + 30.75) / 2,
      openCount: 1,
      resolvedCount: 2,
      pastSlaCount: 2,
    });
  });

  it('#99 TC2 minutes are averaged before any rounding', () => {
    // Responses of 10 and 19.5 minutes: rounding each one first would give a mean of 15.
    expect(summarise([slowRepair, slowResponse]).meanTimeToRespondMinutes).toBe(14.75);
  });

  it('#99 TC3 a breakdown missing a start or resolution is left out of that mean only', () => {
    const startedOnly = openBreakdown({ reportedAt: at('09:00:00'), startedAt: at('09:30:00') });

    expect(summarise([slowRepair, startedOnly, notStarted])).toMatchObject({
      breakdownCount: 3,
      totalDowntimeMinutes: 70 + 60 + 60,
      meanTimeToRespondMinutes: (10 + 30) / 2,
      meanTimeToRepairMinutes: 60,
      openCount: 2,
      resolvedCount: 1,
    });
  });

  it('#99 TC4 no breakdowns gives zeros and empty means', () => {
    expect(summarise([])).toEqual({
      breakdownCount: 0,
      totalDowntimeMinutes: 0,
      averageDowntimeMinutes: null,
      meanTimeToRespondMinutes: null,
      meanTimeToRepairMinutes: null,
      openCount: 0,
      resolvedCount: 0,
      pastSlaCount: 0,
    });
  });

  it('#99 TC5 open breakdowns are measured to server now', () => {
    const open = openBreakdown({ reportedAt: at('09:00:00') });

    expect(summariseBreakdowns([open], [], at('09:20:00')).totalDowntimeMinutes).toBe(20);
    expect(summariseBreakdowns([open], [], at('09:45:00')).totalDowntimeMinutes).toBe(45);
  });

  it('#99 TC5 a reopened breakdown is measured to server now, not to its old completion time', () => {
    const reopened = openBreakdown({
      status: WorkOrderStatus.Reopened,
      startedAt: at('08:10:00'),
      resolvedAt: at('08:30:00'),
    });

    expect(summarise([reopened])).toMatchObject({
      totalDowntimeMinutes: 120,
      meanTimeToRepairMinutes: null,
      openCount: 1,
      pastSlaCount: 1,
    });
  });

  it('#99 TC3 a breakdown resolved without a recorded start is in neither mean and does not become past SLA later', () => {
    const resolvedQuickly = resolvedBreakdown({ resolvedAt: at('08:05:00') });

    expect(summarise([resolvedQuickly])).toMatchObject({
      totalDowntimeMinutes: 5,
      meanTimeToRespondMinutes: null,
      meanTimeToRepairMinutes: null,
      resolvedCount: 1,
      pastSlaCount: 0,
    });
  });

  it('#99 TC3 a resolved breakdown without a completion time stays in the downtime, measured to now', () => {
    const missingResolution = resolvedBreakdown({ startedAt: at('08:10:00') });

    expect(summarise([missingResolution])).toMatchObject({
      totalDowntimeMinutes: 120,
      meanTimeToRepairMinutes: null,
      openCount: 0,
      resolvedCount: 1,
    });
  });
});
