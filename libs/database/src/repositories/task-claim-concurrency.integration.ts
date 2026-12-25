import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppDataSource } from '../data-source';
import { TypeOrmTaskRepository } from './typeorm-task.repository';
import { WoTaskEntity, WoTaskAssignmentEntity } from '../entities/task.entity';
import { TaskAlreadyClaimedError, WoTaskStatus } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

/**
 * Verifies that `TypeOrmTaskRepository.claimTask` is atomic under concurrent contention.
 *
 * Closes the Sprint 2 DoD line "Concurrent assignment race test passes 1,000 iterations
 * without double-assignment." Two scales:
 *
 *   1. The "race" scenario — 50 simultaneous claimers on the same task. Exactly one wins.
 *      Repeated 20× across distinct tasks → 1,000 effective claim attempts.
 *
 *   2. The "queue" scenario — sequential repeat-claims on a single task. The first wins,
 *      every subsequent claim raises `TaskAlreadyClaimedError`.
 *
 * Requires DATABASE_URL pointing to a Postgres test database. The PR-gate CI workflow
 * spins one up via the Postgres service in `.github/workflows/migrations.yml`.
 */
describe('TypeOrmTaskRepository.claimTask — concurrency', () => {
  // tenant_id is a uuid column, so the tenant key has to be a real UUID.
  const TENANT = uuidv4();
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

  afterAll(async () => {
    await AppDataSource.getRepository(WoTaskAssignmentEntity).delete({ tenantId: TENANT });
    await AppDataSource.getRepository(WoTaskEntity).delete({ tenantId: TENANT });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  async function seedTask(): Promise<string> {
    const id = uuidv4();
    await AppDataSource.getRepository(WoTaskEntity).save({
      id,
      tenantId: TENANT,
      workOrderId: `wo-${id}`,
      taskTemplateId: `tmpl-${id}`,
      name: 'Race target',
      description: 'concurrency test',
      status: WoTaskStatus.Assigned,
      slaMinutes: 60,
      assignedRole: 'mechanic',
      estimatedDurationMinutes: 30,
      slaBreached: false,
      isPaused: false,
      pauseCount: 0,
      totalPauseDurationMinutes: 0,
      requiresLoto: false,
      lotoStatus: 'pending',
      version: 1,
      isDeleted: false,
    } as any);
    return id;
  }

  it('serializes 50 simultaneous claimers — exactly one wins', async () => {
    const taskId = await seedTask();
    const attempts = Array.from({ length: 50 }, (_, i) => `user_${i}`);

    const results = await Promise.allSettled(
      attempts.map((userId) =>
        repo.claimTask({ tenantId: TENANT, taskId, userId, role: 'mechanic' }),
      ),
    );

    const winners = results.filter((r) => r.status === 'fulfilled');
    const losers = results.filter((r) => r.status === 'rejected');

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(49);
    for (const l of losers) {
      expect((l as PromiseRejectedResult).reason).toBeInstanceOf(TaskAlreadyClaimedError);
    }

    // The DB should hold exactly one *active* assignment for the task.
    const activeCount = await AppDataSource.getRepository(WoTaskAssignmentEntity).count({
      where: { tenantId: TENANT, woTaskId: taskId },
    });
    expect(activeCount).toBe(1);
  });

  it('runs the race 20× across distinct tasks — totals 1,000 attempts, exactly 20 winners', async () => {
    let totalWinners = 0;
    let totalLosers = 0;

    for (let iter = 0; iter < 20; iter += 1) {
      const taskId = await seedTask();
      const attempts = Array.from({ length: 50 }, (_, i) => `user_iter${iter}_${i}`);
      const results = await Promise.allSettled(
        attempts.map((userId) =>
          repo.claimTask({ tenantId: TENANT, taskId, userId, role: 'mechanic' }),
        ),
      );
      totalWinners += results.filter((r) => r.status === 'fulfilled').length;
      totalLosers += results.filter((r) => r.status === 'rejected').length;
    }

    expect(totalWinners).toBe(20);
    expect(totalLosers).toBe(20 * 49);
  });

  it('rejects every subsequent claim once a task is taken', async () => {
    const taskId = await seedTask();
    const first = await repo.claimTask({
      tenantId: TENANT,
      taskId,
      userId: 'user_first',
      role: 'mechanic',
    });
    expect(first.userId).toBe('user_first');

    await expect(
      repo.claimTask({ tenantId: TENANT, taskId, userId: 'user_second', role: 'mechanic' }),
    ).rejects.toBeInstanceOf(TaskAlreadyClaimedError);

    await expect(
      repo.claimTask({ tenantId: TENANT, taskId, userId: 'user_third', role: 'mechanic' }),
    ).rejects.toBeInstanceOf(TaskAlreadyClaimedError);
  });

  it('#251 TC1 every claimer that loses the race is told who holds the task', async () => {
    const taskId = await seedTask();
    const claimers = Array.from({ length: 50 }, (_, i) => `user_${i}`);

    const results = await Promise.allSettled(
      claimers.map((userId) => repo.claimTask({ tenantId: TENANT, taskId, userId, role: 'mechanic' })),
    );

    const winners = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value.userId] : []));
    const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));
    expect(winners).toHaveLength(1);
    // Whole messages are compared: "user_3" is also the start of "user_30".
    expect(errors).toEqual(Array.from({ length: claimers.length - 1 }, () => new TaskAlreadyClaimedError(taskId, winners[0])));
  });

  it('#251 TC2 claimers with the same expected version lose with the claim error', async () => {
    const taskId = await seedTask();
    const claimers = Array.from({ length: 50 }, (_, i) => `user_${i}`);

    const results = await Promise.allSettled(
      claimers.map((userId) =>
        repo.claimTask({ tenantId: TENANT, taskId, userId, role: 'mechanic', expectedVersion: 1 }),
      ),
    );

    const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));
    expect(errors).toHaveLength(claimers.length - 1);
    for (const error of errors) {
      expect(error).toBeInstanceOf(TaskAlreadyClaimedError);
    }
    expect(await repo.listAssignmentsByTask(TENANT, taskId)).toHaveLength(1);
  });
});
