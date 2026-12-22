import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { DowntimeCauseCategory, WoTask, WoTaskStatus, WorkOrderPriority, WorkOrderStatus, WorkOrderType } from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';
// The engine is imported only by this test, to drive the same steps as the work-order service;
// the dependency rule keeps it out of libs/database itself.
import { WorkflowEngine, createChecklistByType, getDefaultPolicy } from '@aiopsxpert/workflow';
import { AppDataSource } from '../data-source';
import { TypeOrmWorkOrderRepository } from './work-order.repository';
import { TypeOrmTaskRepository } from './typeorm-task.repository';
import { WorkOrderEntity, WorkOrderAssetEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';
import { WoTaskEntity, WoTaskAssignmentEntity } from '../entities/task.entity';
import { DowntimeRecordEntity } from '../entities/asset.entity';
import { TypeOrmDowntimeRepository } from './typeorm-downtime.repository';

describe('Breakdown work order lifecycle against the database (#139)', () => {
  // tenantId is a `uuid` column, so it must be a real UUID.
  const TENANT = uuidv4();
  const ASSET_ID = 'asset-loom-4';
  const engine = new WorkflowEngine();
  const breakdownPolicy = getDefaultPolicy(WorkOrderType.Breakdown);

  let workOrderRepo: TypeOrmWorkOrderRepository;
  let taskRepo: TypeOrmTaskRepository;
  let downtimeRepo: TypeOrmDowntimeRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    workOrderRepo = new TypeOrmWorkOrderRepository(
      AppDataSource.getRepository(WorkOrderEntity),
      AppDataSource.getRepository(WorkOrderAssetEntity),
      AppDataSource.getRepository(WorkOrderHistoryEntity),
      AppDataSource.getRepository(InspectionEntity),
      AppDataSource.getRepository(InspectionItemEntity),
    );
    taskRepo = new TypeOrmTaskRepository(
      AppDataSource.getRepository(WoTaskEntity),
      AppDataSource.getRepository(WoTaskAssignmentEntity),
    );
    downtimeRepo = new TypeOrmDowntimeRepository(AppDataSource.getRepository(DowntimeRecordEntity));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(DowntimeRecordEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(WorkOrderHistoryEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(WorkOrderAssetEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId: TENANT });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function completeTask(task: WoTask): Promise<WoTask> {
    const started = engine.startTask(task, { byUserId: 'tech-1', expectedVersion: task.version });
    const completed = engine.completeTask(started.task, {
      byUserId: 'tech-1',
      expectedVersion: started.task.version,
      policy: breakdownPolicy,
      actualBreakdownReason: 'Worn drive belt',
      photoUrls: ['evidence/loom-4-belt.jpg'],
    });
    return taskRepo.saveTask(completed.task);
  }

  it('#139 TC1 a breakdown can be created, given tasks and approved against the database', async () => {
    const created = engine.createWorkOrder({
      tenantId: TENANT,
      siteId: 'site-1',
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.High,
      title: 'Loom 4 stopped',
      createdBy: 'supervisor-1',
    });
    const workOrderId = created.workOrder.id;
    await workOrderRepo.saveWorkOrder(created.workOrder);
    await workOrderRepo.saveWorkOrderAsset({ id: createId(), tenantId: TENANT, workOrderId, assetId: ASSET_ID });
    await downtimeRepo.save({
      id: createId(),
      tenantId: TENANT,
      assetId: ASSET_ID,
      workOrderId,
      startedAt: created.workOrder.createdAt,
      causeCategory: DowntimeCauseCategory.Breakdown,
      reportedBy: created.workOrder.createdBy,
      reportedAt: created.workOrder.createdAt,
      isPlanned: false,
    });
    await workOrderRepo.saveWorkOrderHistory(created.history);

    const checklist = createChecklistByType(TENANT, 'category-looms', WorkOrderType.Breakdown);
    const generated = engine.generateTasks({
      tenantId: TENANT,
      workOrderId,
      checklistTemplate: checklist.checklist,
      taskTemplates: checklist.tasks,
      dependencies: checklist.dependencies,
      assetIds: [ASSET_ID],
    });
    await taskRepo.saveTasks(generated);

    for (const task of generated) {
      await completeTask(task);
    }
    const tasksAfterWork = await taskRepo.listTasksByWorkOrder(TENANT, workOrderId);
    const finished = engine.updateWorkOrderProgress(created.workOrder, tasksAfterWork, created.workOrder.version);
    await workOrderRepo.saveWorkOrder(finished);
    const [openDowntime] = await downtimeRepo.findByAssetId(TENANT, ASSET_ID);
    expect(openDowntime.endedAt).toBeFalsy();
    await downtimeRepo.save({ ...openDowntime, endedAt: finished.completedAt ?? new Date() });
    const approved = engine.approveWorkOrder(finished, { byUserId: 'manager-1', expectedVersion: finished.version });
    await workOrderRepo.saveWorkOrderHistory(approved.history);
    await workOrderRepo.saveWorkOrder(approved.workOrder);

    const storedWorkOrder = await workOrderRepo.findById(TENANT, workOrderId);
    expect(storedWorkOrder?.status).toBe(WorkOrderStatus.Approved);
    expect(storedWorkOrder?.progressPercentage).toBe(100);

    const storedAssets = await workOrderRepo.listWorkOrderAssetsByWorkOrderId(TENANT, workOrderId);
    expect(storedAssets.map((link) => link.assetId)).toEqual([ASSET_ID]);

    const storedTasks = await taskRepo.listTasksByWorkOrder(TENANT, workOrderId);
    expect(storedTasks).toHaveLength(generated.length);
    expect(storedTasks.every((task) => task.status === WoTaskStatus.Completed)).toBe(true);

    expect(await downtimeRepo.findActiveByAssetId(TENANT, ASSET_ID)).toBeNull();
    const storedDowntime = await downtimeRepo.findByAssetId(TENANT, ASSET_ID);
    expect(storedDowntime.map((record) => record.workOrderId)).toEqual([workOrderId]);
    expect(storedDowntime[0].endedAt).toBeInstanceOf(Date);

    const storedHistory = await workOrderRepo.listWorkOrderHistory(TENANT, workOrderId);
    expect(storedHistory.map((row) => row.eventType)).toEqual(
      expect.arrayContaining([created.history.eventType, approved.history.eventType]),
    );
  });
});
