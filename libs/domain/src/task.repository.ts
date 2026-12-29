import { WoTask, WoTaskAssignment } from './index';

export interface ClaimTaskInput {
  tenantId: string;
  taskId: string;
  userId: string;
  role: string;
  /** Expected version for optimistic concurrency. If provided and mismatched, claim fails. */
  expectedVersion?: number;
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
  listTasksByStatus(tenantId: string, status: string): Promise<WoTask[]>;
  listActiveWorkerLoads(tenantId: string): Promise<any[]>; // Returns WorkerLoadItem[]
}
