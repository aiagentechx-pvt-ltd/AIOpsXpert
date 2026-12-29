import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  UserRole,
  WorkOrderPriority,
  WorkOrderStatus,
  WorkOrderType,
  WoTaskStatus,
  type WorkOrder,
  type WoTask,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { InspectionEntity, InspectionItemEntity } from '../entities/inspection.entity';
import { WoTaskAssignmentEntity, WoTaskEntity } from '../entities/task.entity';
import { WorkOrderAssetEntity, WorkOrderEntity, WorkOrderHistoryEntity } from '../entities/work-order.entity';
import { TypeOrmTaskRepository } from './typeorm-task.repository';
import { TypeOrmWorkOrderRepository } from './work-order.repository';

/** The SLA figures of the dashboard, counted from the tasks. Needs DATABASE_URL to name a migrated database. */
describe('#498 the SLA figures of the dashboard', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  // Both tenants use the same site ids, so only the tenant filter can keep B's rows out.
  const PUNE = uuidv4();
  const DELHI = uuidv4();
  const PERIOD_START = new Date('2026-02-08T12:00:00.000Z');
  const IN_PERIOD = new Date('2026-03-01T12:00:00.000Z');
  const BEFORE_PERIOD = new Date('2026-02-08T11:59:59.000Z');

  let taskRepo: TypeOrmTaskRepository;
  let workOrderRepo: TypeOrmWorkOrderRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) await AppDataSource.initialize();
    taskRepo = new TypeOrmTaskRepository(
      AppDataSource.getRepository(WoTaskEntity),
      AppDataSource.getRepository(WoTaskAssignmentEntity),
    );
    workOrderRepo = new TypeOrmWorkOrderRepository(
      AppDataSource.getRepository(WorkOrderEntity),
      AppDataSource.getRepository(WorkOrderAssetEntity),
      AppDataSource.getRepository(WorkOrderHistoryEntity),
      AppDataSource.getRepository(InspectionEntity),
      AppDataSource.getRepository(InspectionItemEntity),
    );
  });

  afterEach(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId });
      await AppDataSource.getRepository(WorkOrderEntity).delete({ tenantId });
    }
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) await AppDataSource.destroy();
  });

  /** Returns the id of a new open critical work order. */
  async function storedWorkOrder(tenantId: string, siteId: string): Promise<string> {
    const workOrder: WorkOrder = {
      id: uuidv4(),
      tenantId,
      siteId,
      type: WorkOrderType.Breakdown,
      priority: WorkOrderPriority.Critical,
      status: WorkOrderStatus.InProgress,
      title: 'Loom 4 stopped',
      createdBy: 'user-1',
      createdAt: IN_PERIOD,
      reassignmentCount: 0,
      progressPercentage: 0,
      version: 1,
    };
    await workOrderRepo.saveWorkOrder(workOrder);
    return workOrder.id;
  }

  async function storeTask(tenantId: string, workOrderId: string, overrides: Partial<WoTask>): Promise<void> {
    await taskRepo.saveTask({
      id: uuidv4(),
      tenantId,
      workOrderId,
      taskTemplateId: uuidv4(),
      name: 'Replace the bearing',
      status: WoTaskStatus.InProgress,
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 30,
      slaBreached: false,
      isPaused: false,
      pauseCount: 0,
      requiresLoto: false,
      lotoStatus: 'pending',
      version: 1,
      ...overrides,
    });
  }

  it("#498 TC1 only the tenant's tasks of the period and site are counted", async () => {
    const pune = await storedWorkOrder(TENANT_A, PUNE);
    const delhi = await storedWorkOrder(TENANT_A, DELHI);
    const puneOfOtherTenant = await storedWorkOrder(TENANT_B, PUNE);
    const inTime: Partial<WoTask> = { status: WoTaskStatus.Completed, completedAt: IN_PERIOD };
    const late: Partial<WoTask> = { ...inTime, slaBreached: true };

    await storeTask(TENANT_A, pune, { ...inTime, completedAt: PERIOD_START });
    await storeTask(TENANT_A, pune, inTime);
    await storeTask(TENANT_A, pune, inTime);
    await storeTask(TENANT_A, pune, late);
    await storeTask(TENANT_A, delhi, late);
    await storeTask(TENANT_B, puneOfOtherTenant, late);
    // None of these counts.
    await storeTask(TENANT_A, pune, { ...late, completedAt: BEFORE_PERIOD });
    await storeTask(TENANT_A, pune, { ...late, slaMinutes: 0 });
    await storeTask(TENANT_A, pune, { ...late, isDeleted: true });
    // A reopened task keeps the time at which it was completed.
    await storeTask(TENANT_A, pune, { ...late, status: WoTaskStatus.Assigned });

    expect(await taskRepo.countCompletedSlaTasks(TENANT_A, PERIOD_START, PUNE)).toEqual({ total: 4, slaBreached: 1 });
    expect(await taskRepo.countCompletedSlaTasks(TENANT_A, PERIOD_START)).toEqual({ total: 5, slaBreached: 2 });
    expect(await taskRepo.countCompletedSlaTasks(TENANT_B, PERIOD_START, DELHI)).toEqual({ total: 0, slaBreached: 0 });
  });

  it('#498 TC3 only an overdue task is a warning', async () => {
    const pune = await storedWorkOrder(TENANT_A, PUNE);
    await storeTask(TENANT_A, pune, {});
    expect(await taskRepo.countSlaBreachedTasks(TENANT_A)).toBe(0);

    const delhi = await storedWorkOrder(TENANT_A, DELHI);
    const puneOfOtherTenant = await storedWorkOrder(TENANT_B, PUNE);
    await storeTask(TENANT_A, pune, { slaBreached: true });
    await storeTask(TENANT_A, pune, { slaBreached: true, status: WoTaskStatus.Paused });
    await storeTask(TENANT_A, pune, { slaBreached: true, status: WoTaskStatus.Completed, completedAt: IN_PERIOD });
    await storeTask(TENANT_A, pune, { slaBreached: true, isDeleted: true });
    await storeTask(TENANT_A, delhi, { slaBreached: true });
    await storeTask(TENANT_B, puneOfOtherTenant, { slaBreached: true });

    expect(await taskRepo.countSlaBreachedTasks(TENANT_A, PUNE)).toBe(2);
    expect(await taskRepo.countSlaBreachedTasks(TENANT_A)).toBe(3);
  });
});
