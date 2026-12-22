import { describe, expect, it } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  User,
  UserRole,
  WoTask,
  WoTaskStatus,
  WorkOrderPriority,
  WorkerSession,
  WorkerSessionStatus,
  WorkOrderType,
  AssignmentStrategyType
} from '@aiopsxpert/domain';
import { AssignmentEngine, WorkerLoadItem } from './index';

const users: User[] = [
  {
    id: 'u_mech_1',
    tenantId: 'tenant_a',
    name: 'Rahim',
    role: UserRole.Mechanic,
    skills: [UserRole.Mechanic],
    skillLevel: 3
  },
  {
    id: 'u_mech_2',
    tenantId: 'tenant_a',
    name: 'Karim',
    role: UserRole.Mechanic,
    skills: [UserRole.Mechanic, UserRole.Electrician],
    skillLevel: 4
  }
];

const sessions: WorkerSession[] = users.map((user) => ({
  id: `session_${user.id}`,
  tenantId: 'tenant_a',
  userId: user.id,
  poolId: 'pool_1',
  workDate: '2026-04-30',
  shiftStart: new Date('2026-04-30T08:00:00.000Z'),
  shiftEnd: new Date('2026-04-30T16:00:00.000Z'),
  checkinTime: new Date('2026-04-30T08:00:00.000Z'),
  status: WorkerSessionStatus.Active
}));

const task: WoTask = {
  id: 'task_1',
  tenantId: 'tenant_a',
  workOrderId: 'wo_1',
  taskTemplateId: 'tmpl_1',
  name: 'Repair failed component',
  status: WoTaskStatus.Assigned,
  slaMinutes: 30,
  assignedRole: UserRole.Mechanic,
  estimatedDurationMinutes: 30,
  slaBreached: false,
  isPaused: false,
  pauseCount: 0,
  requiresLoto: false,
  lotoStatus: 'pending',
  version: 1
};


describe('AssignmentEngine', () => {
  const engine = new AssignmentEngine(() => new Date('2026-04-30T10:00:00.000Z'));

  it('selects an idle active worker before a loaded worker', () => {
    const loadItems: WorkerLoadItem[] = [
      {
        userId: 'u_mech_2',
        taskId: 'task_busy',
        workOrderId: 'wo_busy',
        status: WoTaskStatus.InProgress,
        priority: WorkOrderPriority.High,
        slaMinutes: 30,
        estimatedDurationMinutes: 60
      }
    ];

    const decision = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      task,
      priority: WorkOrderPriority.Medium,
      users,
      sessions,
      loadItems,
      rules: [],
      userSkills: [],
      skillRequirements: [],
      workOrderType: WorkOrderType.Breakdown
    });

    expect(decision.selectedUser.id).toBe('u_mech_1');
    expect(decision.log.wasIdle).toBe(true);
  });

  it('preempts an in-progress task only for supervisor-triggered critical work', () => {
    const loadItems: WorkerLoadItem[] = [
      {
        userId: 'u_mech_2',
        taskId: 'task_lower_priority',
        workOrderId: 'wo_busy',
        status: WoTaskStatus.InProgress,
        priority: WorkOrderPriority.High,
        slaMinutes: 120,
        estimatedDurationMinutes: 30
      },
      {
        userId: 'u_mech_1',
        taskId: 'task_assigned',
        workOrderId: 'wo_assigned',
        status: WoTaskStatus.Assigned,
        priority: WorkOrderPriority.Critical,
        slaMinutes: 15,
        estimatedDurationMinutes: 60
      }
    ];

    const decision = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_critical',
      task,
      priority: WorkOrderPriority.Critical,
      users,
      sessions,
      loadItems,
      rules: [],
      userSkills: [],
      skillRequirements: [],
      workOrderType: WorkOrderType.Breakdown,
      options: { supervisorTriggered: true }
    });

    expect(decision.log.wasPreempted).toBe(true);
    expect(decision.preemptedTaskId).toBe('task_lower_priority');
  });

  it('calculates load using task weight, SLA priority, and status factor', () => {
    const score = engine.calculateLoadScore('u_mech_1', [
      {
        userId: 'u_mech_1',
        taskId: 'task_a',
        workOrderId: 'wo_a',
        status: WoTaskStatus.Assigned,
        priority: WorkOrderPriority.Critical,
        slaMinutes: 60,
        estimatedDurationMinutes: 30
      }
    ]);

    expect(score).toBeGreaterThan(0);
    expect(score).toBe(5);
  });

  it('matches rules by work order type', () => {
    const rules = [
      {
        id: 'rule_qco',
        tenantId: 'tenant_a',
        name: 'QCO Least Loaded',
        priority: 1,
        isActive: true,
        conditions: {
          workOrderTypes: [WorkOrderType.Qco]
        },
        strategy: {
          type: AssignmentStrategyType.LeastLoaded,
          requireAllMandatorySkills: true,
          preferHigherProficiency: true,
          allowCrossSkill: false,
          maxConcurrentTasks: 2,
          autoAssign: true
        }
      }
    ];

    // Should NOT match for Breakdown
    const decisionBreakdown = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      task,
      priority: WorkOrderPriority.Medium,
      workOrderType: WorkOrderType.Breakdown,
      users,
      sessions,
      loadItems: [],
      rules,
      userSkills: [],
      skillRequirements: []
    });
    expect(decisionBreakdown.log.decisionReason).toContain('Default Fallback');

    // SHOULD match for Qco
    const decisionQco = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      task,
      priority: WorkOrderPriority.Medium,
      workOrderType: WorkOrderType.Qco,
      users,
      sessions,
      loadItems: [],
      rules,
      userSkills: [],
      skillRequirements: []
    });
    expect(decisionQco.log.decisionReason).toContain('Rule: QCO Least Loaded');
  });

  it('matches rule with empty workOrderTypes to all types', () => {
    const rules = [
      {
        id: 'rule_global',
        tenantId: 'tenant_a',
        name: 'Global Rule',
        priority: 1,
        isActive: true,
        conditions: {
          workOrderTypes: [] // empty
        },
        strategy: {
          type: AssignmentStrategyType.LeastLoaded,
          requireAllMandatorySkills: true,
          preferHigherProficiency: true,
          allowCrossSkill: false,
          maxConcurrentTasks: 2,
          autoAssign: true
        }
      }
    ];

    const decisionBreakdown = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      task,
      priority: WorkOrderPriority.Medium,
      workOrderType: WorkOrderType.Breakdown,
      users,
      sessions,
      loadItems: [],
      rules,
      userSkills: [],
      skillRequirements: []
    });
    expect(decisionBreakdown.log.decisionReason).toContain('Rule: Global Rule');

    const decisionMaintenance = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      task,
      priority: WorkOrderPriority.Medium,
      workOrderType: WorkOrderType.Maintenance,
      users,
      sessions,
      loadItems: [],
      rules,
      userSkills: [],
      skillRequirements: []
    });
    expect(decisionMaintenance.log.decisionReason).toContain('Rule: Global Rule');
  });

  it('#144 TC1 an engine assignment gets uuid ids', () => {
    const decision = engine.assign({
      tenantId: 'tenant_a',
      workOrderId: 'wo_1',
      task,
      priority: WorkOrderPriority.Medium,
      users,
      sessions,
      loadItems: [],
      rules: [],
      userSkills: [],
      skillRequirements: [],
      workOrderType: WorkOrderType.Breakdown
    });

    expect(isUuid(decision.assignment.id)).toBe(true);
    expect(isUuid(decision.log.id)).toBe(true);
  });
});
