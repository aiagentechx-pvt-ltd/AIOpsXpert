import { Injectable, Inject } from '@nestjs/common';
import {
  WORKFORCE_REPOSITORY,
  WorkforceRepository,
  User,
  Pool,
  WorkerSession,
  WorkerSessionStatus,
  DESIGNATION_REPOSITORY,
  DesignationRepository,
  SKILL_REPOSITORY,
  SkillRepository,
  Designation,
  Skill,
  ASSIGNMENT_RULE_REPOSITORY,
  AssignmentRuleRepository,
  AssignmentRule,
  TenantContext,
  EntityNotFoundError,
  ValidationError,
} from '@aiopsxpert/domain';
import { 
  CreateUserRequest, 
  CreatePoolRequest, 
  CreateWorkerSessionRequest,
  CreateDesignationRequest,
  UpdateDesignationRequest,
  CreateSkillRequest,
  UpdateSkillRequest,
  CreateAssignmentRuleRequest,
  UpdateAssignmentRuleRequest
} from '@aiopsxpert/api-contracts';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class WorkforceService {
  constructor(
    @Inject(WORKFORCE_REPOSITORY)
    private readonly workforceRepository: WorkforceRepository,
    @Inject(DESIGNATION_REPOSITORY)
    private readonly designationRepository: DesignationRepository,
    @Inject(SKILL_REPOSITORY)
    private readonly skillRepository: SkillRepository,
    @Inject(ASSIGNMENT_RULE_REPOSITORY)
    private readonly assignmentRuleRepository: AssignmentRuleRepository,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listUsers(): Promise<User[]> {
    return this.workforceRepository.listUsersByTenant(this.tenantId);
  }

  async getUser(id: string): Promise<User> {
    const user = await this.workforceRepository.findUserById(this.tenantId, id);
    if (!user) throw new EntityNotFoundError('User', id);
    return user;
  }

  async registerDeviceToken(id: string, token: string): Promise<User> {
    const user = await this.getUser(id);
    user.deviceToken = token;
    return this.workforceRepository.saveUser(user);
  }

  async createUser(input: CreateUserRequest): Promise<User> {
    const user: User = {
      id: uuidv4(),
      tenantId: this.tenantId,
      name: input.name,
      role: input.role,
      skills: input.skills ?? [],
      skillLevel: input.skillLevel ?? 1
    };
    return this.workforceRepository.saveUser(user);
  }

  async listPools(): Promise<Pool[]> {
    return this.workforceRepository.listPoolsByTenant(this.tenantId);
  }

  async getPool(id: string): Promise<Pool> {
    const pool = await this.workforceRepository.findPoolById(this.tenantId, id);
    if (!pool) throw new EntityNotFoundError('Pool', id);
    return pool;
  }

  async createPool(input: CreatePoolRequest): Promise<Pool> {
    const pool: Pool = {
      id: uuidv4(),
      tenantId: this.tenantId,
      name: input.name,
      locationIds: input.locationIds ?? [],
      skillType: input.skillType
    };
    return this.workforceRepository.savePool(pool);
  }

  async listActiveSessions(): Promise<WorkerSession[]> {
    return this.workforceRepository.listActiveSessions(this.tenantId);
  }

  async createWorkerSession(input: CreateWorkerSessionRequest): Promise<WorkerSession> {
    const session: WorkerSession = {
      id: uuidv4(),
      tenantId: this.tenantId,
      userId: input.userId,
      poolId: input.poolId,
      workDate: input.workDate,
      shiftStart: new Date(input.shiftStart),
      shiftEnd: new Date(input.shiftEnd),
      status: input.status ?? WorkerSessionStatus.Active,
      checkinTime: new Date()
    };
    return this.workforceRepository.saveWorkerSession(session);
  }

  async getAvailabilitySummary(filters?: {
    status?: string;
    skill?: string;
    siteId?: string;
    sortBy?: 'name' | 'loadScore' | 'status';
  }): Promise<any[]> {
    const users = await this.workforceRepository.listUsersByTenant(this.tenantId);
    const activeSessions = await this.workforceRepository.listActiveSessions(this.tenantId);

    const sessionMap = new Map(activeSessions.map(s => [s.userId, s]));

    let availability = users.map(user => {
      const session = sessionMap.get(user.id);
      let status = 'Offline';
      if (session) {
        if (session.status === WorkerSessionStatus.Active) {
          status = session.currentTaskId ? 'Assigned' : 'Available';
        } else if (session.status === WorkerSessionStatus.Break) {
          status = 'On Break';
        }
      }
      return {
        userId: user.id,
        name: user.name,
        role: user.role,
        skills: user.skills,
        skillLevel: user.skillLevel,
        status,
        currentTaskId: session?.currentTaskId || null,
        poolId: session?.poolId || null,
      };
    });

    if (filters?.status) {
      availability = availability.filter(a => a.status.toLowerCase() === filters.status!.toLowerCase());
    }

    if (filters?.skill) {
      availability = availability.filter(a =>
        a.skills.some((s: string) => s.toLowerCase().includes(filters.skill!.toLowerCase()))
      );
    }

    const sortBy = filters?.sortBy ?? 'status';
    const statusOrder: Record<string, number> = { Available: 0, Assigned: 1, 'On Break': 2, Offline: 3 };
    availability.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'loadScore') return (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
      return (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9);
    });

    return availability;
  }

  async getUtilisationMetrics(): Promise<{
    teamUtilisationPct: number;
    assignedCount: number;
    availableCount: number;
    onBreakCount: number;
    offlineCount: number;
    overallocatedCount: number;
    byUser: Array<{ userId: string; name: string; role: string; status: string; utilised: boolean }>;
  }> {
    const availability = await this.getAvailabilitySummary();
    const total = availability.length;
    const assigned = availability.filter(w => w.status === 'Assigned');
    const available = availability.filter(w => w.status === 'Available');
    const onBreak = availability.filter(w => w.status === 'On Break');
    const offline = availability.filter(w => w.status === 'Offline');
    const active = assigned.length + available.length + onBreak.length;
    const teamUtilisationPct = active > 0 ? Math.round((assigned.length / active) * 100) : 0;

    return {
      teamUtilisationPct,
      assignedCount: assigned.length,
      availableCount: available.length,
      onBreakCount: onBreak.length,
      offlineCount: offline.length,
      overallocatedCount: 0,
      byUser: availability.map(w => ({
        userId: w.userId,
        name: w.name,
        role: w.role,
        status: w.status,
        utilised: w.status === 'Assigned',
      })),
    };
  }

  async manualAssign(userId: string, woTaskId: string): Promise<{ message: string; userId: string; woTaskId: string }> {
    const availability = await this.getAvailabilitySummary({ status: 'Available' });
    const worker = availability.find(w => w.userId === userId);
    if (!worker) {
      throw new ValidationError(`Worker ${userId} is not available for assignment (not active or already assigned)`);
    }
    return { message: `Worker ${userId} manually assigned to task ${woTaskId}`, userId, woTaskId };
  }

  // ===== Designations =====

  async listDesignations(): Promise<Designation[]> {
    return this.designationRepository.findByTenant(this.tenantId);
  }

  async createDesignation(input: CreateDesignationRequest): Promise<Designation> {
    const designation: Designation = {
      id: uuidv4(),
      tenantId: this.tenantId,
      name: input.name,
      code: input.code,
      defaultRoleTypes: input.defaultRoleTypes,
      tier: input.tier,
      isActive: input.isActive ?? true
    };
    return this.designationRepository.create(designation);
  }

  async updateDesignation(id: string, input: UpdateDesignationRequest): Promise<Designation> {
    return this.designationRepository.update(this.tenantId, id, input);
  }

  // ===== Skills =====
  async listSkills(): Promise<Skill[]> {
    return this.skillRepository.findSkillsByTenant(this.tenantId);
  }

  async createSkill(input: CreateSkillRequest): Promise<Skill> {
    const skill: Skill = {
      id: uuidv4(),
      tenantId: this.tenantId,
      name: input.name,
      code: input.code,
      category: input.category,
      isActive: input.isActive ?? true
    };
    return this.skillRepository.createSkill(skill);
  }

  async updateSkill(id: string, input: UpdateSkillRequest): Promise<Skill> {
    return this.skillRepository.updateSkill(this.tenantId, id, input);
  }

  // ===== Assignment Rules =====

  async listAssignmentRules(): Promise<AssignmentRule[]> {
    return this.assignmentRuleRepository.findByTenant(this.tenantId);
  }

  async createAssignmentRule(input: CreateAssignmentRuleRequest): Promise<AssignmentRule> {
    const rule: AssignmentRule = {
      id: uuidv4(),
      tenantId: this.tenantId,
      name: input.name,
      priority: input.priority,
      isActive: input.isActive ?? true,
      conditions: input.conditions,
      strategy: input.strategy
    };
    return this.assignmentRuleRepository.create(rule);
  }

  async updateAssignmentRule(id: string, input: UpdateAssignmentRuleRequest): Promise<AssignmentRule> {
    return this.assignmentRuleRepository.update(this.tenantId, id, input);
  }

  async deleteAssignmentRule(id: string): Promise<void> {
    return this.assignmentRuleRepository.delete(this.tenantId, id);
  }

  async toggleAssignmentRule(id: string, isActive: boolean): Promise<void> {
    return this.assignmentRuleRepository.toggleActive(this.tenantId, id, isActive);
  }

  async reorderAssignmentRules(ruleIds: string[]): Promise<void> {
    return this.assignmentRuleRepository.reorder(this.tenantId, ruleIds);
  }
}
