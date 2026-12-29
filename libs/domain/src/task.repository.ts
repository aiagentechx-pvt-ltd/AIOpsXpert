import { WoTask, WoTaskAssignment } from './index';

export interface ClaimTaskInput {
  tenantId: string;
  taskId: string;
  userId: string;
  role: string;
  /** Expected version for optimistic concurrency. If provided and mismatched, claim fails. */
  expectedVersion?: number;
}

/** Completed tasks that had an agreed time, and how many of them have `slaBreached` true. */
export interface CompletedSlaTaskCounts {
  total: number;
  slaBreached: number;
}

export interface TaskRepository {
  findTaskById(tenantId: string, id: string): Promise<WoTask | null>;
  listTasksByWorkOrder(tenantId: string, workOrderId: string): Promise<WoTask[]>;
  /** One flat list for all the work orders, oldest task first. */
  listTasksByWorkOrders(tenantId: string, workOrderIds: string[]): Promise<WoTask[]>;
  saveTask(task: WoTask): Promise<WoTask>;
  saveTasks(tasks: WoTask[]): Promise<WoTask[]>;

  findAssignmentById(tenantId: string, id: string): Promise<WoTaskAssignment | null>;
  listAssignmentsByTask(tenantId: string, taskId: string): Promise<WoTaskAssignment[]>;
  saveAssignment(assignment: WoTaskAssignment): Promise<WoTaskAssignment>;
  /**
   * Atomically claim a task for the given user.
   *
   * Implementations MUST guarantee that at most one caller succeeds when the same task
   * is claimed concurrently — typically using `SELECT … FOR UPDATE` on the task row
   * inside a transaction. Losers must observe `TaskAlreadyClaimedError`.
   *
   * Returns the persisted `WoTaskAssignment` on success.
   */
  claimTask(input: ClaimTaskInput): Promise<WoTaskAssignment>;
  getLastAssignmentTimestamps(tenantId: string, userIds: string[]): Promise<Record<string, Date>>;
  listTasksByAssignedUser(tenantId: string, userId: string): Promise<WoTask[]>;
  listActiveTasks(tenantId: string): Promise<WoTask[]>;
  /**
   * Tasks in progress or paused with `slaBreached` false whose `startedAt` plus `slaMinutes` lies before `now`,
   * longest overdue first. Paused time counts, and a task with 0 minutes is never listed.
   * `WorkflowEngine.completeTask` and `getSlaAlerts` measure the same limit in whole minutes, so within half a minute
   * of the limit they can differ from this list.
   */
  listOverdueTasks(tenantId: string, now: Date): Promise<WoTask[]>;
  /**
   * Sets `slaBreached` on a task that is in progress or paused, and answers true only to the caller that changed it.
   * It does not check the time. The task's version stays, so an open screen can still save.
   */
  markSlaBreached(tenantId: string, taskId: string): Promise<boolean>;
  /**
   * Counts the tasks completed at `since` or later. A task with 0 minutes has no agreed time and does not count.
   * With a `siteId`, only the tasks of that site's work orders count.
   */
  countCompletedSlaTasks(tenantId: string, since: Date, siteId?: string): Promise<CompletedSlaTaskCounts>;
  /** Tasks in progress or paused with `slaBreached` true, of the tenant or of one site's work orders. */
  countSlaBreachedTasks(tenantId: string, siteId?: string): Promise<number>;
  listTasksByStatus(tenantId: string, status: string): Promise<WoTask[]>;
  listActiveWorkerLoads(tenantId: string): Promise<any[]>; // Returns WorkerLoadItem[]
}
