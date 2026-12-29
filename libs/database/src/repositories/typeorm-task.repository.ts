import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository, SelectQueryBuilder } from 'typeorm';
import {
  ClaimTaskInput,
  CompletedSlaTaskCounts,
  TaskAlreadyClaimedError,
  TaskRepository,
  WoTask,
  WoTaskAssignment,
  WoTaskStatus,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { WoTaskEntity, WoTaskAssignmentEntity } from '../entities/task.entity';
import { WorkOrderEntity } from '../entities/work-order.entity';

/** The statuses in which the time limit of a task runs. */
const STARTED_STATUSES = [WoTaskStatus.InProgress, WoTaskStatus.Paused];

@Injectable()
export class TypeOrmTaskRepository implements TaskRepository {
  constructor(
    @InjectRepository(WoTaskEntity)
    private readonly taskRepo: Repository<WoTaskEntity>,
    @InjectRepository(WoTaskAssignmentEntity)
    private readonly assignmentRepo: Repository<WoTaskAssignmentEntity>,
  ) {}

  /**
   * Atomically claim a task for the given user.
   *
   * Implementation: claims the task by
   *   1. opening a `READ COMMITTED` transaction,
   *   2. selecting the task row `FOR UPDATE` so concurrent claimers wait in line for it,
   *   3. checking for any *active* assignment (assigned/in_progress/paused) and refusing
   *      the claim if one already exists,
   *   4. inserting a new assignment row + bumping the task's optimistic version.
   *
   * Why not `SERIALIZABLE`: once the lock is free, a waiting claimer must see what the winner
   * committed, to report who holds the task. `READ COMMITTED` reads that afresh in every query;
   * `SERIALIZABLE` ends the claimer with a database error instead. A stale `expectedVersion` is
   * refused before that check, so its error does not name the holder.
   *
   * `SELECT FOR UPDATE` is the standard pattern. The Redis distributed lock in the
   * codebase is for cross-process coordination; this is the database-level guarantee
   * that's correct even without Redis (e.g. unit/integration tests on a single Postgres).
   */
  async claimTask(input: ClaimTaskInput): Promise<WoTaskAssignment> {
    const ds: DataSource = this.taskRepo.manager.connection;
    return ds.transaction('READ COMMITTED', async (manager) => {
      const taskRepoTx = manager.getRepository(WoTaskEntity);
      const assignRepoTx = manager.getRepository(WoTaskAssignmentEntity);

      const task = await taskRepoTx
        .createQueryBuilder('t')
        .setLock('pessimistic_write')
        .where('t.tenantId = :tenantId', { tenantId: input.tenantId })
        .andWhere('t.id = :id', { id: input.taskId })
        .andWhere('t.isDeleted = false')
        .getOne();

      if (!task) {
        throw new Error(`Task ${input.taskId} not found in tenant ${input.tenantId}`);
      }

      if (input.expectedVersion !== undefined && task.version !== input.expectedVersion) {
        throw new TaskAlreadyClaimedError(input.taskId, 'concurrent-modifier');
      }

      const existingActive = await assignRepoTx
        .createQueryBuilder('a')
        .where('a.tenantId = :tenantId', { tenantId: input.tenantId })
        .andWhere('a.woTaskId = :taskId', { taskId: input.taskId })
        .andWhere('a.status IN (:...statuses)', {
          statuses: ['assigned', 'in_progress', 'paused'],
        })
        .getOne();

      if (existingActive) {
        throw new TaskAlreadyClaimedError(input.taskId, existingActive.userId);
      }

      const assignment: WoTaskAssignment = {
        id: uuidv4(),
        tenantId: input.tenantId,
        woTaskId: input.taskId,
        userId: input.userId,
        role: input.role as any,
        status: 'assigned' as any,
        assignedAt: new Date(),
      };

      await assignRepoTx.save(this.mapToAssignmentEntity(assignment));
      await taskRepoTx.update({ id: input.taskId, tenantId: input.tenantId }, { version: (task.version ?? 0) + 1 });
      return assignment;
    });
  }

  async findTaskById(tenantId: string, id: string): Promise<WoTask | null> {
    const entity = await this.taskRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.mapToTaskDomain(entity) : null;
  }

  async listTasksByWorkOrder(tenantId: string, workOrderId: string): Promise<WoTask[]> {
    const entities = await this.taskRepo.find({
      where: { tenantId, workOrderId, isDeleted: false },
      order: { createdAt: 'ASC' },
    });
    return entities.map((e) => this.mapToTaskDomain(e));
  }

  /**
   * Tasks of many work orders in one query. Each id is one query parameter, and PostgreSQL
   * allows 65,535 of them in a query, shared with the other filters.
   */
  async listTasksByWorkOrders(tenantId: string, workOrderIds: string[]): Promise<WoTask[]> {
    if (workOrderIds.length === 0) return [];
    const entities = await this.taskRepo.find({
      where: { tenantId, workOrderId: In(workOrderIds), isDeleted: false },
      order: { createdAt: 'ASC' },
    });
    return entities.map((e) => this.mapToTaskDomain(e));
  }

  async saveTask(task: WoTask): Promise<WoTask> {
    const entity = this.mapToTaskEntity(task);
    const saved = await this.taskRepo.save(entity);
    return this.mapToTaskDomain(saved);
  }

  async saveTasks(tasks: WoTask[]): Promise<WoTask[]> {
    const entities = tasks.map((t) => this.mapToTaskEntity(t));
    const saved = await this.taskRepo.save(entities);
    return saved.map((e) => this.mapToTaskDomain(e));
  }

  async findAssignmentById(tenantId: string, id: string): Promise<WoTaskAssignment | null> {
    const entity = await this.assignmentRepo.findOne({ where: { tenantId, id } });
    return entity ? this.mapToAssignmentDomain(entity) : null;
  }

  async listAssignmentsByTask(tenantId: string, taskId: string): Promise<WoTaskAssignment[]> {
    const entities = await this.assignmentRepo.find({ where: { tenantId, woTaskId: taskId } });
    return entities.map((e) => this.mapToAssignmentDomain(e));
  }

  async saveAssignment(assignment: WoTaskAssignment): Promise<WoTaskAssignment> {
    const entity = this.mapToAssignmentEntity(assignment);
    const saved = await this.assignmentRepo.save(entity);
    return this.mapToAssignmentDomain(saved);
  }

  private mapToTaskDomain(entity: WoTaskEntity): WoTask {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      workOrderId: entity.workOrderId,
      taskTemplateId: entity.taskTemplateId,
      assetId: entity.assetId,
      name: entity.name,
      description: entity.description,
      status: entity.status,
      slaMinutes: entity.slaMinutes,
      assignedRole: entity.assignedRole as any,
      estimatedDurationMinutes: entity.estimatedDurationMinutes,
      startedAt: entity.startedAt,
      completedAt: entity.completedAt,
      actualDuration: entity.actualDuration,
      slaBreached: entity.slaBreached,
      isPaused: entity.isPaused,
      pauseCount: entity.pauseCount,
      totalPauseDurationMinutes: entity.totalPauseDurationMinutes,
      currentPauseStartedAt: entity.currentPauseStartedAt,
      pauseReason: entity.pauseReason,
      slaRemainingMinutes: entity.slaRemainingMinutes,
      requiresLoto: entity.requiresLoto,
      lotoStatus: entity.lotoStatus as any,
      lotoAppliedBy: entity.lotoAppliedBy,
      lotoAppliedAt: entity.lotoAppliedAt,
      photoUrls: entity.photoUrls,
      // Null when it was not stored, whatever the entity's type says. Number(null) would make it 0.
      measurementValue: entity.measurementValue == null ? entity.measurementValue : Number(entity.measurementValue),
      measurementUnit: entity.measurementUnit,
      notes: entity.notes,
      version: entity.version,
      isDeleted: entity.isDeleted,
      deletedAt: entity.deletedAt,
    };
  }

  private mapToTaskEntity(domain: WoTask): WoTaskEntity {
    const entity = new WoTaskEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.workOrderId = domain.workOrderId;
    entity.taskTemplateId = domain.taskTemplateId;
    entity.assetId = domain.assetId;
    entity.name = domain.name;
    entity.description = domain.description;
    entity.status = domain.status;
    entity.slaMinutes = domain.slaMinutes;
    entity.assignedRole = domain.assignedRole;
    entity.estimatedDurationMinutes = domain.estimatedDurationMinutes;
    entity.startedAt = domain.startedAt;
    entity.completedAt = domain.completedAt;
    entity.actualDuration = domain.actualDuration;
    entity.slaBreached = domain.slaBreached;
    entity.isPaused = domain.isPaused;
    entity.pauseCount = domain.pauseCount ?? 0;
    entity.totalPauseDurationMinutes = domain.totalPauseDurationMinutes ?? 0;
    entity.currentPauseStartedAt = domain.currentPauseStartedAt;
    entity.pauseReason = domain.pauseReason;
    entity.slaRemainingMinutes = domain.slaRemainingMinutes;
    entity.requiresLoto = domain.requiresLoto;
    entity.lotoStatus = domain.lotoStatus;
    entity.lotoAppliedBy = domain.lotoAppliedBy;
    entity.lotoAppliedAt = domain.lotoAppliedAt;
    entity.photoUrls = domain.photoUrls;
    entity.measurementValue = domain.measurementValue;
    entity.measurementUnit = domain.measurementUnit;
    entity.notes = domain.notes;
    entity.version = domain.version;
    entity.isDeleted = domain.isDeleted ?? false;
    entity.deletedAt = domain.deletedAt;
    return entity;
  }

  private mapToAssignmentDomain(entity: WoTaskAssignmentEntity): WoTaskAssignment {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      woTaskId: entity.woTaskId,
      userId: entity.userId,
      role: entity.role,
      status: entity.status,
      assignedAt: entity.assignedAt,
      startedAt: entity.startedAt,
      completedAt: entity.completedAt,
    };
  }

  private mapToAssignmentEntity(domain: WoTaskAssignment): WoTaskAssignmentEntity {
    const entity = new WoTaskAssignmentEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.woTaskId = domain.woTaskId;
    entity.userId = domain.userId;
    entity.role = domain.role;
    entity.status = domain.status;
    entity.assignedAt = domain.assignedAt;
    entity.startedAt = domain.startedAt;
    entity.completedAt = domain.completedAt;
    return entity;
  }

  async getLastAssignmentTimestamps(tenantId: string, userIds: string[]): Promise<Record<string, Date>> {
    if (userIds.length === 0) return {};

    const results = await this.assignmentRepo
      .createQueryBuilder('a')
      .select('a.userId', 'userId')
      .addSelect('MAX(a.assignedAt)', 'lastAssignedAt')
      .where('a.tenantId = :tenantId', { tenantId })
      .andWhere('a.userId IN (:...userIds)', { userIds })
      .groupBy('a.userId')
      .getRawMany();

    const map: Record<string, Date> = {};
    results.forEach((r) => {
      map[r.userId] = new Date(r.lastAssignedAt);
    });
    return map;
  }

  async listTasksByAssignedUser(tenantId: string, userId: string): Promise<WoTask[]> {
    const assignmentEntities = await this.assignmentRepo.find({ where: { tenantId, userId } });
    const taskIds = [...new Set(assignmentEntities.map((a) => a.woTaskId))];
    if (taskIds.length === 0) return [];

    const entities = await this.taskRepo
      .createQueryBuilder('t')
      .where('t.tenantId = :tenantId', { tenantId })
      .andWhere('t.id IN (:...taskIds)', { taskIds })
      .andWhere('t.isDeleted = false')
      .orderBy('t.createdAt', 'DESC')
      .getMany();
    return entities.map((e) => this.mapToTaskDomain(e));
  }

  async listActiveTasks(tenantId: string): Promise<WoTask[]> {
    const statuses = ['assigned', 'in_progress', 'paused'];
    const entities = await this.taskRepo
      .createQueryBuilder('t')
      .where('t.tenantId = :tenantId', { tenantId })
      .andWhere('t.status IN (:...statuses)', { statuses })
      .andWhere('t.isDeleted = false')
      .orderBy('t.createdAt', 'ASC')
      .getMany();
    return entities.map((e) => this.mapToTaskDomain(e));
  }

  async listOverdueTasks(tenantId: string, now: Date): Promise<WoTask[]> {
    const entities = await this.taskRepo
      .createQueryBuilder('t')
      .where('t.tenantId = :tenantId', { tenantId })
      .andWhere('t.status IN (:...statuses)', { statuses: STARTED_STATUSES })
      .andWhere('t.isDeleted = false')
      .andWhere('t.slaBreached = false')
      .andWhere('t.slaMinutes > 0')
      .andWhere("t.startedAt + t.slaMinutes * interval '1 minute' < :now", { now })
      .orderBy("t.startedAt + t.slaMinutes * interval '1 minute'", 'ASC')
      .getMany();
    return entities.map((entity) => this.mapToTaskDomain(entity));
  }

  async markSlaBreached(tenantId: string, taskId: string): Promise<boolean> {
    const result = await this.taskRepo
      .createQueryBuilder()
      .update(WoTaskEntity)
      // TypeORM raises the version of every update that does not set it.
      .set({ slaBreached: true, version: () => 'version' })
      .where('id = :taskId', { taskId })
      .andWhere('tenantId = :tenantId', { tenantId })
      .andWhere('status IN (:...statuses)', { statuses: STARTED_STATUSES })
      .andWhere('isDeleted = false')
      .andWhere('slaBreached = false')
      .execute();
    return result.affected === 1;
  }

  async countCompletedSlaTasks(tenantId: string, since: Date, siteId?: string): Promise<CompletedSlaTaskCounts> {
    const completedTasks = this.queryTasks(tenantId, siteId)
      .andWhere('t.status = :status', { status: WoTaskStatus.Completed })
      .andWhere('t.completedAt >= :since', { since })
      .andWhere('t.slaMinutes > 0');
    const breachedTasks = completedTasks.clone().andWhere('t.slaBreached = true');

    const [total, slaBreached] = await Promise.all([completedTasks.getCount(), breachedTasks.getCount()]);
    return { total, slaBreached };
  }

  async countSlaBreachedTasks(tenantId: string, siteId?: string): Promise<number> {
    return this.queryTasks(tenantId, siteId)
      .andWhere('t.status IN (:...statuses)', { statuses: STARTED_STATUSES })
      .andWhere('t.slaBreached = true')
      .getCount();
  }

  /** The tasks of the tenant, or of the work orders at one of its sites. */
  private queryTasks(tenantId: string, siteId?: string): SelectQueryBuilder<WoTaskEntity> {
    const tasks = this.taskRepo
      .createQueryBuilder('t')
      .where('t.tenantId = :tenantId', { tenantId })
      .andWhere('t.isDeleted = false');
    if (!siteId) return tasks;

    return tasks.innerJoin(
      WorkOrderEntity,
      'wo',
      'CAST(wo.id AS text) = t.workOrderId AND wo.tenantId = t.tenantId AND wo.siteId = :siteId',
      { siteId },
    );
  }

  async listTasksByStatus(tenantId: string, status: string): Promise<WoTask[]> {
    const entities = await this.taskRepo
      .createQueryBuilder('t')
      .where('t.tenantId = :tenantId', { tenantId })
      .andWhere('t.status = :status', { status })
      .andWhere('t.isDeleted = false')
      .orderBy('t.createdAt', 'ASC')
      .getMany();
    return entities.map((e) => this.mapToTaskDomain(e));
  }

  async listActiveWorkerLoads(tenantId: string): Promise<any[]> {
    const statuses = ['assigned', 'in_progress', 'paused'];

    const results = await this.taskRepo
      .createQueryBuilder('t')
      .innerJoin('wo_task_assignment', 'a', 'a.wo_task_id::text = t.id::text AND a.tenant_id::text = t.tenant_id::text')
      .innerJoin('work_order', 'wo', 'wo.id::text = t.work_order_id::text AND wo.tenant_id::text = t.tenant_id::text')
      .where('t.tenant_id = :tenantId', { tenantId })
      .andWhere('t.status IN (:...statuses)', { statuses })
      .andWhere('a.status IN (:...aStatuses)', { aStatuses: ['assigned', 'in_progress', 'paused'] })
      .select([
        'a.userId as userId',
        't.id as taskId',
        't.workOrderId as workOrderId',
        't.status as status',
        'wo.priority as priority',
        't.slaMinutes as slaMinutes',
        't.estimatedDurationMinutes as estimatedDurationMinutes',
      ])
      .getRawMany();

    return results;
  }
}
