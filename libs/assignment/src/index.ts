import {
  AssignmentLog,
  AssignmentStatus,
  User,
  UserRole,
  WoTask,
  WoTaskAssignment,
  WoTaskStatus,
  WorkOrderPriority,
  WorkerSession,
  WorkerSessionStatus,
  priorityRank,
  priorityWeights,
  taskStatusFactors,
  AssignmentRule,
  AssignmentStrategyType,
  WorkOrderType
} from '@aiopsxpert/domain';
// Ids are plain uuids, never createId('<prefix>'): wo_task_assignment and assignment_log store id as uuid.
import { Clock, createId, systemClock } from '@aiopsxpert/utils';
import { GpsEngine } from '@aiopsxpert/gps';

export interface WorkerLoadItem {
  userId: string;
  taskId: string;
  workOrderId: string;
  status: WoTaskStatus.Assigned | WoTaskStatus.InProgress | WoTaskStatus.Paused;
  priority: WorkOrderPriority;
  slaMinutes: number;
  estimatedDurationMinutes: number;
}

export interface AssignmentOptions {
  allowCrossSkill?: boolean;
  maxPausedTasksPerUser?: number;
  maxConcurrentTasks?: number;
  supervisorTriggered?: boolean;
  now?: Date;
}

export interface AssignmentInput {
  tenantId: string;
  workOrderId: string;
  task: WoTask;
  priority: WorkOrderPriority;
  workOrderType: WorkOrderType;
  users: User[];
  sessions: WorkerSession[];
  loadItems: WorkerLoadItem[];
  rules: AssignmentRule[];
  userSkills: any[]; // UserSkill[]
  skillRequirements: any[]; // AssetCategorySkillRequirement[]
  lastAssignmentTimestamps?: Record<string, Date>;
  taskLocation?: import('@aiopsxpert/domain').GpsCoordinates;
  workerLocations?: Record<string, import('@aiopsxpert/domain').GpsCoordinates>;
  options?: AssignmentOptions & { expiredCertBehavior?: 'block' | 'warn' };
}

export interface AssignmentDecision {
  assignment: WoTaskAssignment;
  log: AssignmentLog;
  selectedUser: User;
  loadByUser: Record<string, number>;
  idleUserIds: string[];
  preemptedTaskId?: string;
}

export class NoEligibleWorkerError extends Error {
  constructor(role: UserRole) {
    super(`No active worker session found for role ${role}`);
    this.name = 'NoEligibleWorkerError';
  }
}

export class WorkerAtCapacityError extends Error {
  constructor(userId: string, max: number) {
    super(`Worker ${userId} is already at capacity (${max} active tasks)`);
    this.name = 'WorkerAtCapacityError';
  }
}

export class AlreadyAssignedError extends Error {
  constructor(taskId: string) {
    super(`Task ${taskId} is already assigned`);
    this.name = 'AlreadyAssignedError';
  }
}

export class TaskBlockedError extends Error {
  constructor(taskId: string, reason: string) {
    super(`Task ${taskId} is blocked: ${reason}`);
    this.name = 'TaskBlockedError';
  }
}

export class AssignmentEngine {
  constructor(private readonly clock: Clock = systemClock) {}

  assign(input: AssignmentInput): AssignmentDecision {
    if (input.task.status === WoTaskStatus.WaitingForParts) {
      throw new TaskBlockedError(input.task.id, 'Waiting for spare parts');
    }

    const now = input.options?.now ?? this.clock();
    const candidates = this.getEligibleWorkers(input.users, input.sessions, input.task.assignedRole, input);

    if (candidates.length === 0) {
      throw new NoEligibleWorkerError(input.task.assignedRole);
    }

    const maxConcurrent = input.options?.maxConcurrentTasks ?? 3;
    const capacityFilteredCandidates = candidates.filter(user => {
      const activeTaskCount = input.loadItems.filter(
        item => item.userId === user.id && [WoTaskStatus.Assigned, WoTaskStatus.InProgress].includes(item.status)
      ).length;
      return activeTaskCount < maxConcurrent;
    });

    if (capacityFilteredCandidates.length === 0) {
      // If we only passed one user (manual assignment) and they are at capacity
      if (input.users.length === 1) {
        throw new WorkerAtCapacityError(input.users[0].id, maxConcurrent);
      }
      throw new NoEligibleWorkerError(input.task.assignedRole);
    }

    const loadByUser = Object.fromEntries(capacityFilteredCandidates.map((user) => [user.id, this.calculateLoadScore(user.id, input.loadItems)]));
    const idleUserIds = capacityFilteredCandidates
      .filter((user) => this.isIdle(user.id, input.sessions, input.loadItems))
      .map((user) => user.id);

    // Evaluate assignment rules
    const matchingRule = this.findMatchingRule(input.task, input.priority, input.rules, input.workOrderType);
    
    let selected: User;
    let strategyUsed: string;

    if (matchingRule) {
      selected = this.selectByRule(capacityFilteredCandidates, matchingRule, loadByUser, idleUserIds, input);
      strategyUsed = `Rule: ${matchingRule.name} (${matchingRule.strategy.type})`;
    } else {
      // Fallback to FIFO (Least Loaded)
      selected = this.selectWorker(capacityFilteredCandidates, loadByUser, idleUserIds);
      strategyUsed = 'Default Fallback (Least Loaded)';
    }

    const preemptedTaskId = this.findPreemptableTask(selected.id, input.priority, input.loadItems, input.options);
    const wasIdle = idleUserIds.includes(selected.id);
    const wasPreempted = Boolean(preemptedTaskId);

    const assignment: WoTaskAssignment = {
      id: createId(),
      tenantId: input.tenantId,
      woTaskId: input.task.id,
      userId: selected.id,
      role: input.task.assignedRole,
      status: AssignmentStatus.Assigned,
      assignedAt: now
    };

    const log: AssignmentLog = {
      id: createId(),
      tenantId: input.tenantId,
      workOrderId: input.workOrderId,
      selectedUserId: selected.id,
      loadScore: loadByUser[selected.id],
      wasIdle,
      wasPreempted,
      previousTaskId: preemptedTaskId,
      decisionReason: `${strategyUsed} | ${this.describeDecision(wasIdle, wasPreempted, input.options?.allowCrossSkill === true)}`,
      timestamp: now
    };

    return {
      assignment,
      log,
      selectedUser: selected,
      loadByUser,
      idleUserIds,
      preemptedTaskId
    };
  }

  calculateLoadScore(userId: string, loadItems: WorkerLoadItem[]): number {
    const score = loadItems
      .filter((item) => item.userId === userId)
      .reduce((sum, item) => {
        const taskWeight = Math.max(1, item.estimatedDurationMinutes / 30);
        const slaPriority = priorityWeights[item.priority] * Math.max(1, 120 / Math.max(1, item.slaMinutes));
        const statusFactor = taskStatusFactors[item.status];

        return sum + taskWeight * slaPriority * statusFactor;
      }, 0);

    return Math.round(score * 100) / 100;
  }

  isIdle(userId: string, sessions: WorkerSession[], loadItems: WorkerLoadItem[]): boolean {
    const hasActiveSession = sessions.some((session) => session.userId === userId && session.status === WorkerSessionStatus.Active);
    const hasOpenTask = loadItems.some(
      (item) => item.userId === userId && [WoTaskStatus.Assigned, WoTaskStatus.InProgress].includes(item.status)
    );

    return hasActiveSession && !hasOpenTask;
  }

  private getEligibleWorkers(
    users: User[],
    sessions: WorkerSession[],
    requiredRole: UserRole,
    input: AssignmentInput
  ): User[] {
    const activeUserIds = new Set(
      input.sessions.filter((session) => session.status === WorkerSessionStatus.Active).map((session) => session.userId)
    );

    // 1. Filter by Active Session
    let eligible = input.users.filter((user) => activeUserIds.has(user.id));

    // 2. Filter by RoleType (Executor) or Cross-Skill allowance
    eligible = eligible.filter((user) => 
      user.role === requiredRole || 
      (input.options?.allowCrossSkill === true && user.skills.includes(requiredRole))
    );

    // 3. Filter by Asset Category Skill Requirements (if applicable)
    if (input.task.assetId && input.skillRequirements.length > 0) {
      eligible = eligible.filter((user) => {
        const userSkills = input.userSkills.filter(s => s.userId === user.id);
        
        for (const req of input.skillRequirements) {
          const userSkill = userSkills.find(s => s.skillId === req.skillId);
          
          // Mandatory skill check
          if (req.isMandatory) {
            if (!userSkill || userSkill.proficiencyLevel < req.minProficiency) {
              return false;
            }

            // Certification expiry check
            if (userSkill.certExpiresAt && new Date(userSkill.certExpiresAt) < (input.options?.now ?? new Date())) {
              if (input.options?.expiredCertBehavior === 'block') {
                return false;
              }
            }
          }
        }
        return true;
      });
    }

    return eligible.sort((a, b) => b.skillLevel - a.skillLevel || a.name.localeCompare(b.name));
  }

  private selectWorker(users: User[], loadByUser: Record<string, number>, idleUserIds: string[]): User {
    const idleUsers = users.filter((user) => idleUserIds.includes(user.id));
    const pool = idleUsers.length > 0 ? idleUsers : users;

    return [...pool].sort((a, b) => loadByUser[a.id] - loadByUser[b.id] || b.skillLevel - a.skillLevel || a.name.localeCompare(b.name))[0];
  }

  private findMatchingRule(
    task: WoTask, 
    priority: WorkOrderPriority, 
    rules: AssignmentRule[],
    workOrderType: WorkOrderType
  ): AssignmentRule | undefined {
    // Sort rules by priority (lower number = higher priority)
    const sortedRules = [...rules].sort((a, b) => a.priority - b.priority);

    return sortedRules.find(rule => {
      if (!rule.isActive) return false;

      const { workOrderTypes, workOrderPriorities, assetCategoryIds, siteIds } = rule.conditions;

      if (workOrderPriorities?.length && !workOrderPriorities.includes(priority)) return false;
      
      // Actually filter by work order type
      if (workOrderTypes?.length && !workOrderTypes.includes(workOrderType)) return false;

      if (assetCategoryIds?.length && task.assetId && !assetCategoryIds.includes('ANY') && !assetCategoryIds.includes(task.assetId)) {
        return false;
      }
      
      return true;
    });
  }

  private selectByRule(candidates: User[], rule: AssignmentRule, loadByUser: Record<string, number>, idleUserIds: string[], input: AssignmentInput): User {
    const strategy = rule.strategy;
    let pool = [...candidates];

    switch (strategy.type) {
      case AssignmentStrategyType.LeastLoaded:
        return this.selectWorker(pool, loadByUser, idleUserIds);
      
      case AssignmentStrategyType.RoundRobin:
        // Pick the user who was assigned a task the longest time ago
        return pool.sort((a, b) => {
          const timeA = input.lastAssignmentTimestamps?.[a.id]?.getTime() ?? 0;
          const timeB = input.lastAssignmentTimestamps?.[b.id]?.getTime() ?? 0;
          return timeA - timeB || loadByUser[a.id] - loadByUser[b.id];
        })[0];

      case AssignmentStrategyType.NearestGps:
        if (input.taskLocation && input.workerLocations) {
          const gpsEngine = new GpsEngine();
          return pool.sort((a, b) => {
            const locA = input.workerLocations![a.id];
            const locB = input.workerLocations![b.id];
            
            // If we don't have location for a worker, sort them to the end
            if (!locA && !locB) return loadByUser[a.id] - loadByUser[b.id];
            if (!locA) return 1;
            if (!locB) return -1;
            
            const distA = gpsEngine.calculateDistance(input.taskLocation!, locA);
            const distB = gpsEngine.calculateDistance(input.taskLocation!, locB);
            
            return distA - distB || loadByUser[a.id] - loadByUser[b.id];
          })[0];
        }
        // Fallback if no location data is provided
        return pool.sort((a, b) => loadByUser[a.id] - loadByUser[b.id])[0];

      case AssignmentStrategyType.Fifo:
      case AssignmentStrategyType.SkillMatch:
      default:
        // Default to SkillMatch (highest proficiency) then Least Loaded
        return pool.sort((a, b) => b.skillLevel - a.skillLevel || loadByUser[a.id] - loadByUser[b.id])[0];
    }
  }

  private findPreemptableTask(
    userId: string,
    newPriority: WorkOrderPriority,
    loadItems: WorkerLoadItem[],
    options: AssignmentOptions = {}
  ): string | undefined {
    if (newPriority !== WorkOrderPriority.Critical || options.supervisorTriggered !== true) {
      return undefined;
    }

    const maxPaused = options.maxPausedTasksPerUser ?? 1;
    const pausedCount = loadItems.filter((item) => item.userId === userId && item.status === WoTaskStatus.Paused).length;
    if (pausedCount >= maxPaused) {
      return undefined;
    }

    const candidates = loadItems.filter(
      (item) =>
        item.userId === userId &&
        item.status === WoTaskStatus.InProgress &&
        priorityRank(newPriority) >= priorityRank(item.priority)
    );

    return candidates.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || b.estimatedDurationMinutes - a.estimatedDurationMinutes)[0]
      ?.taskId;
  }

  private describeDecision(wasIdle: boolean, wasPreempted: boolean, allowedCrossSkill: boolean): string {
    if (wasPreempted) {
      return 'Critical task assigned with supervisor-approved preemption';
    }

    if (wasIdle) {
      return 'Assigned to idle active worker with required skill';
    }

    if (allowedCrossSkill) {
      return 'Assigned to lowest-load eligible worker with cross-skill allowance';
    }

    return 'Assigned to lowest-load active worker with required skill';
  }
}
export * from './workforce-identity';
