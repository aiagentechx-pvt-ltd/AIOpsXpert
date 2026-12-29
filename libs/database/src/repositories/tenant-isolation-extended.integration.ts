import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { AppDataSource } from '../data-source';
import { TypeOrmWorkRequestRepository } from './typeorm-work-request.repository';
import { TypeOrmTaskRepository } from './typeorm-task.repository';
import { TypeOrmNotificationRepository } from './typeorm-notification.repository';
import { TypeOrmAuditLogRepository } from './typeorm-audit-log.repository';
import { TypeOrmMeterReadingRepository } from './typeorm-meter-reading.repository';
import { WorkRequestEntity } from '../entities/work-request.entity';
import { WoTaskEntity, WoTaskAssignmentEntity } from '../entities/task.entity';
import { NotificationEntity } from '../entities/notification.entity';
import { NotificationPreferenceEntity } from '../entities/notification-preference.entity';
import { AuditLogEntity } from '../entities/compliance.entity';
import { MeterReadingEntity } from '../entities/meter-reading.entity';
import {
  WorkRequestStatus,
  WorkRequestCategory,
  WorkOrderPriority,
  WoTaskStatus,
  NotificationChannel,
  NotificationStatus,
  NotificationType,
  IntervalType,
  UserRole,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

/**
 * Sprint 0 production gate: extends tenant-isolation.integration.ts to cover
 * five additional high-risk repositories. Any new repo that exposes a list, search,
 * or aggregation method should add a case here.
 *
 *  - WorkRequest    public submission portal — leak risk is reputational
 *  - WoTask         largest query surface; touches every active operation
 *  - Notification   cross-tenant alert leak would be PII-grade
 *  - AuditLog       compliance-critical — must NEVER leak across tenants
 *  - MeterReading   IoT hypertable — highest-volume table, so isolation must hold under load
 */
describe('Tenant Isolation Integration — extended coverage', () => {
  // tenant_id is a uuid column, so these keys must be real UUIDs.
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const SITE_ID = uuidv4();

  let workRequestRepo: TypeOrmWorkRequestRepository;
  let taskRepo: TypeOrmTaskRepository;
  let notificationRepo: TypeOrmNotificationRepository;
  let auditRepo: TypeOrmAuditLogRepository;
  let meterRepo: TypeOrmMeterReadingRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    workRequestRepo = new TypeOrmWorkRequestRepository(AppDataSource.getRepository(WorkRequestEntity));
    taskRepo = new TypeOrmTaskRepository(
      AppDataSource.getRepository(WoTaskEntity),
      AppDataSource.getRepository(WoTaskAssignmentEntity),
    );
    notificationRepo = new TypeOrmNotificationRepository(
      AppDataSource.getRepository(NotificationEntity),
      AppDataSource.getRepository(NotificationPreferenceEntity),
    );
    auditRepo = new TypeOrmAuditLogRepository(AppDataSource.getRepository(AuditLogEntity));
    meterRepo = new TypeOrmMeterReadingRepository(AppDataSource.getRepository(MeterReadingEntity));

    await seedTenantData(TENANT_A);
    await seedTenantData(TENANT_B);
  });

  afterAll(async () => {
    await AppDataSource.getRepository(WorkRequestEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(WorkRequestEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(NotificationEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(NotificationEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(AuditLogEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(AuditLogEntity).delete({ tenantId: TENANT_B });
    await AppDataSource.getRepository(MeterReadingEntity).delete({ tenantId: TENANT_A });
    await AppDataSource.getRepository(MeterReadingEntity).delete({ tenantId: TENANT_B });

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function seedTenantData(tenantId: string) {
    const workOrderId = `wo-${tenantId}`;
    const assetId = `asset-${tenantId}`;

    for (let i = 0; i < 3; i++) {
      await workRequestRepo.create({
        id: uuidv4(),
        tenantId,
        title: `Request ${i} - ${tenantId}`,
        description: 'isolation test',
        requestedBy: 'user1',
        requestedAt: new Date(),
        priority: WorkOrderPriority.Medium,
        status: WorkRequestStatus.Submitted,
        category: WorkRequestCategory.General,
        siteId: SITE_ID,
        photoUrls: [],
      } as any);
    }

    for (let i = 0; i < 4; i++) {
      await taskRepo.saveTask({
        id: uuidv4(),
        tenantId,
        workOrderId,
        taskTemplateId: `tmpl-${tenantId}-${i}`,
        assetId,
        name: `Task ${i} - ${tenantId}`,
        description: 'isolation test',
        status: i === 0 ? WoTaskStatus.Assigned : WoTaskStatus.Completed,
        slaMinutes: 60,
        assignedRole: 'mechanic',
        estimatedDurationMinutes: 30,
        slaBreached: false,
        isPaused: false,
        pauseCount: 0,
        totalPauseDurationMinutes: 0,
        requiresLoto: false,
      } as any);
    }

    for (let i = 0; i < 3; i++) {
      await notificationRepo.create({
        id: uuidv4(),
        tenantId,
        recipientUserId: 'user1',
        channel: NotificationChannel.InApp,
        type: NotificationType.Assignment,
        title: `Notify ${i}`,
        body: 'isolation test',
        status: NotificationStatus.Pending,
        sentAt: new Date(),
      } as any);
    }

    for (let i = 0; i < 3; i++) {
      await auditRepo.save({
        id: uuidv4(),
        tenantId,
        userId: 'user1',
        action: 'TEST_ACTION',
        entityType: 'WorkOrder',
        entityId: workOrderId,
        changes: { i },
        timestamp: new Date(),
        version: 1,
      } as any);
    }

    for (let i = 0; i < 5; i++) {
      await meterRepo.save({
        id: uuidv4(),
        tenantId,
        assetId,
        meterType: IntervalType.Hours,
        value: 100 + i,
        readingDate: new Date(Date.now() - i * 60_000),
        recordedBy: 'sensor',
        isDeleted: false,
      } as any);
    }
  }

  // Written through the entity, because `saveTask` does not store the creation time it is given.
  async function seedTask(
    task: Pick<WoTaskEntity, 'workOrderId' | 'name'> & Partial<WoTaskEntity>,
  ): Promise<void> {
    await AppDataSource.getRepository(WoTaskEntity).insert({
      id: uuidv4(),
      tenantId: TENANT_A,
      taskTemplateId: 'tmpl-many',
      assetId: `asset-${TENANT_A}`,
      status: WoTaskStatus.Assigned,
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 30,
      ...task,
    });
  }

  describe('WorkRequestRepository', () => {
    it('findByTenant returns only Tenant A rows', async () => {
      const a = await workRequestRepo.findByTenant(TENANT_A);
      expect(a.length).toBe(3);
      a.forEach((r) => expect(r.tenantId).toBe(TENANT_A));
    });

    it('findById on a TENANT_A id does not return when queried as TENANT_B', async () => {
      const allA = await workRequestRepo.findByTenant(TENANT_A);
      const wrongTenant = await workRequestRepo.findById(TENANT_B, allA[0].id);
      expect(wrongTenant).toBeNull();
    });
  });

  describe('TaskRepository', () => {
    it('listTasksByWorkOrder strictly filters by tenant', async () => {
      const tasksA = await taskRepo.listTasksByWorkOrder(TENANT_A, `wo-${TENANT_A}`);
      expect(tasksA.length).toBe(4);
      tasksA.forEach((t) => expect(t.tenantId).toBe(TENANT_A));
    });

    it('listTasksByWorkOrder returns nothing for foreign workOrderId', async () => {
      const tasksWrong = await taskRepo.listTasksByWorkOrder(TENANT_A, `wo-${TENANT_B}`);
      expect(tasksWrong).toEqual([]);
    });

    it('findTaskById on a TENANT_A id rejects TENANT_B caller', async () => {
      const tasksA = await taskRepo.listTasksByWorkOrder(TENANT_A, `wo-${TENANT_A}`);
      const wrongTenant = await taskRepo.findTaskById(TENANT_B, tasksA[0].id);
      expect(wrongTenant).toBeNull();
    });

    it('#321 TC1 tasks of many work orders match loading them one by one', async () => {
      const pumpWorkOrderId = uuidv4();
      const fanWorkOrderId = uuidv4();
      // Saved out of creation order, and alternating between the two work orders.
      await seedTask({ workOrderId: fanWorkOrderId, name: 'fourth', createdAt: new Date('2026-12-04T06:00:00Z') });
      await seedTask({ workOrderId: pumpWorkOrderId, name: 'third', createdAt: new Date('2026-12-03T06:00:00Z') });
      await seedTask({ workOrderId: pumpWorkOrderId, name: 'first', createdAt: new Date('2026-12-01T06:00:00Z') });
      await seedTask({ workOrderId: fanWorkOrderId, name: 'second', createdAt: new Date('2026-12-02T06:00:00Z') });
      await seedTask({ workOrderId: fanWorkOrderId, name: 'deleted', isDeleted: true });

      const tasks = await taskRepo.listTasksByWorkOrders(TENANT_A, [pumpWorkOrderId, fanWorkOrderId]);

      expect(tasks.map((task) => task.name)).toEqual(['first', 'second', 'third', 'fourth']);
      for (const workOrderId of [pumpWorkOrderId, fanWorkOrderId]) {
        expect(tasks.filter((task) => task.workOrderId === workOrderId)).toEqual(
          await taskRepo.listTasksByWorkOrder(TENANT_A, workOrderId),
        );
      }
    });

    it("#321 TC3 another tenant's tasks are never returned", async () => {
      const tasks = await taskRepo.listTasksByWorkOrders(TENANT_A, [`wo-${TENANT_A}`, `wo-${TENANT_B}`]);

      expect(tasks).toHaveLength(4);
      expect(tasks.every((task) => task.tenantId === TENANT_A)).toBe(true);
    });

    it('#321 TC4 an empty list of work orders returns no tasks without a query', async () => {
      const taskEntityRepo = AppDataSource.getRepository(WoTaskEntity);
      const findSpy = vi.spyOn(taskEntityRepo, 'find');
      const watchedTaskRepo = new TypeOrmTaskRepository(
        taskEntityRepo,
        AppDataSource.getRepository(WoTaskAssignmentEntity),
      );
      try {
        expect(await watchedTaskRepo.listTasksByWorkOrders(TENANT_A, [])).toEqual([]);
        expect(findSpy).not.toHaveBeenCalled();
      } finally {
        findSpy.mockRestore();
      }
    });
  });

  describe('NotificationRepository', () => {
    it('findUnreadByUser is tenant-isolated even for identical userId', async () => {
      const a = await notificationRepo.findUnreadByUser(TENANT_A, 'user1');
      const b = await notificationRepo.findUnreadByUser(TENANT_B, 'user1');
      expect(a.length).toBe(3);
      expect(b.length).toBe(3);
      a.forEach((n) => expect(n.tenantId).toBe(TENANT_A));
      b.forEach((n) => expect(n.tenantId).toBe(TENANT_B));
    });
  });

  describe('AuditLogRepository — compliance-critical', () => {
    it('findByEntity returns only the calling tenant logs', async () => {
      const a = await auditRepo.findByEntity(TENANT_A, 'WorkOrder', `wo-${TENANT_A}`);
      expect(a.length).toBe(3);
      a.forEach((log) => expect(log.tenantId).toBe(TENANT_A));
    });

    it('querying for the other tenant\'s entity id yields nothing', async () => {
      const wrongTenant = await auditRepo.findByEntity(TENANT_A, 'WorkOrder', `wo-${TENANT_B}`);
      expect(wrongTenant).toEqual([]);
    });
  });

  describe('MeterReadingRepository — IoT volume', () => {
    it('findLatestForAsset is tenant-scoped', async () => {
      const a = await meterRepo.findLatestForAsset(TENANT_A, `asset-${TENANT_A}`, IntervalType.Hours);
      expect(a?.tenantId).toBe(TENANT_A);
    });

    it('cross-tenant asset lookup returns null', async () => {
      const wrongTenant = await meterRepo.findLatestForAsset(TENANT_A, `asset-${TENANT_B}`, IntervalType.Hours);
      expect(wrongTenant).toBeNull();
    });

    it('findHistory does not leak across tenants', async () => {
      const from = new Date(Date.now() - 60 * 60_000);
      const to = new Date();
      const history = await meterRepo.findHistory(TENANT_A, `asset-${TENANT_A}`, from, to);
      expect(history.length).toBeGreaterThan(0);
      history.forEach((r) => expect(r.tenantId).toBe(TENANT_A));
    });
  });
});
