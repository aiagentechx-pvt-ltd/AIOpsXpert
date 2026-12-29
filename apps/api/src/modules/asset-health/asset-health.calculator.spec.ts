import { describe, expect, it, vi } from 'vitest';
import { PmExecutionLog, PmExecutionLogRepository, WorkOrder, WorkOrderStatus } from '@aiopsxpert/domain';
import { AssetHealthCalculator } from './asset-health.calculator';

const NOW = new Date('2026-12-29T06:00:00Z');
const YESTERDAY = new Date('2026-12-28T06:00:00Z');
const TOMORROW = new Date('2026-12-30T06:00:00Z');

// T comes from the parameter the test double is passed to, or is written out.
function stub<T>(implemented: Partial<NoInfer<T>>): T {
  return implemented as T;
}

const workOrder = (id: string, status: WorkOrderStatus) => stub<WorkOrder>({ id, status });

/** Maintenance that was due yesterday and got a work order. */
const maintenance = (workOrderId: string, changes: Partial<PmExecutionLog> = {}) =>
  stub<PmExecutionLog>({ workOrderId, scheduledDate: YESTERDAY, executionDate: YESTERDAY, status: 'generated', ...changes });

function calculatorWith(workOrders: WorkOrder[], findInDateRange: PmExecutionLogRepository['findInDateRange'] = async () => []) {
  const findsNothing = async () => [];
  return new AssetHealthCalculator(
    stub({ save: async (score) => score }) /* healthRepo */,
    stub({ findInDateRange }) /* pmLogRepo */,
    stub({ findByAssetId: findsNothing }) /* downtimeRepo */,
    stub({ findByAssetId: findsNothing }) /* calibrationRecordRepo */,
    stub({ findByAssetId: findsNothing }) /* calibrationScheduleRepo */,
    stub({ findByAsset: findsNothing }) /* spareUsageRepo */,
    stub({ findByAsset: async () => workOrders }) /* woRepo */,
  );
}

async function maintenanceCompliance(maintenanceLog: PmExecutionLog[], workOrders: WorkOrder[]) {
  const score = await calculatorWith(workOrders).computeAndSave({
    tenantId: 'tenant-a',
    assetId: 'pump',
    now: NOW,
    maintenanceLog,
  });
  return score.components.find((component) => component.name === 'pm_compliance');
}

describe('AssetHealthCalculator', () => {
  it.each([
    { status: WorkOrderStatus.Completed, counted: 'done', percent: 50 },
    { status: WorkOrderStatus.Approved, counted: 'done', percent: 50 },
    { status: WorkOrderStatus.Draft, counted: 'not done', percent: 0 },
    { status: WorkOrderStatus.Created, counted: 'not done', percent: 0 },
    { status: WorkOrderStatus.Assigned, counted: 'not done', percent: 0 },
    { status: WorkOrderStatus.InProgress, counted: 'not done', percent: 0 },
    { status: WorkOrderStatus.Paused, counted: 'not done', percent: 0 },
    { status: WorkOrderStatus.Reopened, counted: 'not done', percent: 0 },
  ])('#486 TC1 a $status work order counts as $counted', async ({ status, percent }) => {
    const workOrders = [workOrder('open', WorkOrderStatus.Assigned), workOrder('other', status)];

    const compliance = await maintenanceCompliance([maintenance('open'), maintenance('other')], workOrders);

    expect(compliance?.rawValue).toBe(percent);
  });

  it.each([
    { case: 'a cancelled one', entry: maintenance('cancelled') },
    { case: 'a future one', entry: maintenance('open', { scheduledDate: TOMORROW }) },
    { case: 'a skipped one', entry: maintenance('open', { status: 'skipped' }) },
    { case: 'a failed one', entry: maintenance('open', { status: 'failed' }) },
    { case: 'one of another asset', entry: maintenance('of-another-asset') },
    { case: 'one without a work order', entry: maintenance('', { workOrderId: undefined }) },
  ])('#486 TC2 $case is left out', async ({ entry }) => {
    const workOrders = [workOrder('open', WorkOrderStatus.Assigned), workOrder('cancelled', WorkOrderStatus.Cancelled)];

    expect(await maintenanceCompliance([entry], workOrders)).toMatchObject({ rawValue: 100, normalizedValue: 1 });
  });

  it('#486 TC2 an asset without due maintenance loses no points', async () => {
    expect(await maintenanceCompliance([], [])).toMatchObject({ rawValue: 100, normalizedValue: 1 });
  });

  it('#486 maintenance that is done early counts', async () => {
    const workOrders = [workOrder('open', WorkOrderStatus.Assigned), workOrder('early', WorkOrderStatus.Completed)];
    const log = [maintenance('open'), maintenance('early', { scheduledDate: TOMORROW })];

    expect((await maintenanceCompliance(log, workOrders))?.rawValue).toBe(50);
  });

  it('#486 maintenance that a meter reading started is due at once', async () => {
    const log = [maintenance('open', { scheduledDate: TOMORROW, meterValueAtExecution: 5000 })];

    expect((await maintenanceCompliance(log, [workOrder('open', WorkOrderStatus.Assigned)]))?.rawValue).toBe(0);
  });

  it('#486 the log is read for the last 90 days', async () => {
    const findInDateRange = vi.fn(async () => []);

    await calculatorWith([], findInDateRange).readMaintenanceLog('tenant-a', NOW);

    expect(findInDateRange).toHaveBeenCalledWith('tenant-a', new Date('2026-09-30T06:00:00Z'), NOW);
  });
});
