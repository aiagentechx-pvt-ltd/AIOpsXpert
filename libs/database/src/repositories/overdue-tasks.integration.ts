import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { UserRole, WoTask, WoTaskStatus } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { AppDataSource } from '../data-source';
import { WoTaskAssignmentEntity, WoTaskEntity } from '../entities/task.entity';
import { TypeOrmTaskRepository } from './typeorm-task.repository';

/** Which started tasks have run out of time, and that each is marked once. Needs DATABASE_URL to name a migrated database. */
describe('Overdue tasks', () => {
  const TENANT_A = uuidv4();
  const TENANT_B = uuidv4();
  const NOW = new Date('2026-03-10T12:00:00.000Z');
  let repo: TypeOrmTaskRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    repo = new TypeOrmTaskRepository(
      AppDataSource.getRepository(WoTaskEntity),
      AppDataSource.getRepository(WoTaskAssignmentEntity),
    );
  });

  afterEach(async () => {
    for (const tenantId of [TENANT_A, TENANT_B]) {
      await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId });
    }
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  function minutesBeforeNow(minutes: number): Date {
    return new Date(NOW.getTime() - minutes * 60_000);
  }

  /** Returns the id of a new task that is overdue at NOW, unless the overrides say otherwise. */
  async function storedTask(overrides: Partial<WoTask> = {}): Promise<string> {
    const id = uuidv4();
    await repo.saveTask({
      id,
      tenantId: TENANT_A,
      workOrderId: uuidv4(),
      taskTemplateId: uuidv4(),
      name: 'Replace the bearing',
      status: WoTaskStatus.InProgress,
      slaMinutes: 60,
      assignedRole: UserRole.Mechanic,
      estimatedDurationMinutes: 30,
      startedAt: minutesBeforeNow(61),
      slaBreached: false,
      isPaused: false,
      pauseCount: 0,
      requiresLoto: false,
      lotoStatus: 'pending',
      version: 1,
      ...overrides,
    });
    return id;
  }

  async function overdueIds(tenantId = TENANT_A): Promise<string[]> {
    const tasks = await repo.listOverdueTasks(tenantId, NOW);
    return tasks.map((task) => task.id);
  }

  it('#393 TC1 a task is overdue once its time has run out', async () => {
    const oneMinuteOver = await storedTask();
    await storedTask({ startedAt: minutesBeforeNow(59) });
    await storedTask({ startedAt: minutesBeforeNow(60) });
    // Started later than the first task, but with a shorter limit it ran out earlier.
    const twentyMinutesOver = await storedTask({ startedAt: minutesBeforeNow(30), slaMinutes: 10 });

    expect(await overdueIds()).toEqual([twentyMinutesOver, oneMinuteOver]);
  });

  it('#393 TC2 only started, open and unmarked tasks are listed', async () => {
    const pausedId = await storedTask({ status: WoTaskStatus.Paused });
    for (const status of Object.values(WoTaskStatus)) {
      if (status !== WoTaskStatus.InProgress && status !== WoTaskStatus.Paused) {
        await storedTask({ status });
      }
    }
    await storedTask({ startedAt: undefined });
    await storedTask({ slaMinutes: 0 });
    await storedTask({ slaBreached: true });
    await storedTask({ isDeleted: true });

    expect(await overdueIds()).toEqual([pausedId]);
  });

  it('#393 TC3 only one caller marks a task', async () => {
    // One round can pass by luck, when the calls happen to run one after the other.
    for (let round = 0; round < 5; round += 1) {
      const taskId = await storedTask();

      const answers = await Promise.all(Array.from({ length: 10 }, () => repo.markSlaBreached(TENANT_A, taskId)));

      expect(answers.filter(Boolean)).toHaveLength(1);
      // The version stays, so a claim that expects it still succeeds.
      expect(await repo.findTaskById(TENANT_A, taskId)).toMatchObject({ slaBreached: true, version: 1 });
    }
    expect(await overdueIds()).toEqual([]);
  });

  it('#393 a completed or deleted task is not marked', async () => {
    const completedId = await storedTask({ status: WoTaskStatus.Completed });
    const deletedId = await storedTask({ isDeleted: true });

    expect(await repo.markSlaBreached(TENANT_A, completedId)).toBe(false);
    expect(await repo.markSlaBreached(TENANT_A, deletedId)).toBe(false);
    expect(await repo.findTaskById(TENANT_A, completedId)).toMatchObject({ slaBreached: false });
  });

  it("#393 TC4 another tenant's task is left alone", async () => {
    const taskId = await storedTask();

    expect(await overdueIds(TENANT_B)).toEqual([]);
    expect(await repo.markSlaBreached(TENANT_B, taskId)).toBe(false);
    expect(await overdueIds()).toEqual([taskId]);
  });
});
