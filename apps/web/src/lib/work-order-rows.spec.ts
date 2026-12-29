import { WorkOrderPriority, WorkOrderStatus, WorkOrderType, type WorkOrder } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { loadWorkOrderRows, toWorkOrderRows } from './work-order-rows';

const pune = { id: 'site-1', name: 'Pune plant' };

const breakdown: WorkOrder = {
  id: 'aaaaaaaa-0000-4000-8000-000000000001',
  tenantId: 'tenant-1',
  siteId: 'site-1',
  title: 'Belt snapped',
  type: WorkOrderType.Breakdown,
  priority: WorkOrderPriority.High,
  status: WorkOrderStatus.Created,
  createdBy: 'user-1',
  createdAt: new Date('2026-12-29T10:00:00Z'),
  reassignmentCount: 0,
  progressPercentage: 0,
  version: 1,
};

/** The API's answer, which the client types as the bare list. */
function answerWith<Item>(data?: Item[]) {
  return Promise.resolve(Object.assign([], { data }));
}

describe('the rows of the work-order list', () => {
  it('#312 TC1 a row carries the type and the site name', () => {
    expect(toWorkOrderRows([breakdown], [pune])).toEqual([
      {
        id: breakdown.id,
        title: 'Belt snapped',
        type: 'breakdown',
        priority: 'high',
        status: 'created',
        siteName: 'Pune plant',
      },
    ]);
  });

  it('#312 TC2 a row with an unknown site is kept', () => {
    const [row] = toWorkOrderRows([breakdown], []);

    expect(row.id).toBe(breakdown.id);
    expect(row.siteName).toBeUndefined();
  });

  it('#312 a work order without a title is named by its id', () => {
    expect(toWorkOrderRows([{ ...breakdown, title: undefined }], [pune])[0].title).toBe('Work Order #aaaaaaaa');
  });

  it('#312 the rows are read from the data of the answers', async () => {
    const rows = await loadWorkOrderRows(answerWith([breakdown]), answerWith([pune]));

    expect(rows).toEqual(toWorkOrderRows([breakdown], [pune]));
  });

  it('#312 the list does not depend on the sites', async () => {
    const rows = await loadWorkOrderRows(answerWith([breakdown]), Promise.reject(new Error('Forbidden')));

    expect(rows).toEqual(toWorkOrderRows([breakdown], []));
  });

  it('#312 a failed load is not an empty list', async () => {
    const failedRequest = Promise.reject(new Error('Failed to fetch'));

    await expect(loadWorkOrderRows(failedRequest, answerWith([pune]))).rejects.toThrow('Failed to fetch');
    await expect(loadWorkOrderRows(answerWith<WorkOrder>(), answerWith([pune]))).rejects.toThrow();
    await expect(loadWorkOrderRows(answerWith<WorkOrder>([]), answerWith([pune]))).resolves.toEqual([]);
  });
});
