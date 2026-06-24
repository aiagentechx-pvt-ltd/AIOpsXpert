import { Injectable, Inject, Logger } from '@nestjs/common';
import { 
  ESCALATION_RULE_REPOSITORY,
  EscalationRule,
  EscalationRuleRepository,
  TenantContext,
  TASK_REPOSITORY,
  TaskRepository,
  CALENDAR_REPOSITORY,
  CalendarRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  WoTaskStatus,
  WoTask
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { EscalationEngine, SlaEngine } from '@aiopsxpert/workflow';

@Injectable()
export class EscalationService {
  private readonly logger = new Logger(EscalationService.name);

  constructor(
    @Inject(ESCALATION_RULE_REPOSITORY)
    private readonly repository: EscalationRuleRepository,
    @Inject(TASK_REPOSITORY)
    private readonly taskRepository: TaskRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly workOrderRepository: WorkOrderRepository,
    @Inject(CALENDAR_REPOSITORY)
    private readonly calendarRepository: CalendarRepository,
    private readonly tenantContext: TenantContext,
    private readonly escalationEngine: EscalationEngine
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async getRules(): Promise<EscalationRule[]> {
    return this.repository.findByTenant(this.tenantId);
  }

  async getRule(id: string): Promise<EscalationRule | null> {
    return this.repository.findById(this.tenantId, id);
  }

  async createRule(input: Omit<EscalationRule, 'id' | 'tenantId'>): Promise<EscalationRule> {
    const rule: EscalationRule = {
      ...input,
      id: uuidv4(),
      tenantId: this.tenantId
    };
    return this.repository.create(rule);
  }

  async updateRule(id: string, input: Partial<Omit<EscalationRule, 'id' | 'tenantId'>>): Promise<EscalationRule> {
    return this.repository.update(this.tenantId, id, input);
  }

  async deleteRule(id: string): Promise<void> {
    return this.repository.toggleActive(this.tenantId, id, false);
  }

  async getActiveEscalations(tenantId: string): Promise<any[]> {
    const rules = await this.repository.findActive(tenantId);
    if (rules.length === 0) return [];

    const activeTasks = await this.taskRepository.listActiveTasks(tenantId);
    if (activeTasks.length === 0) return [];

    const calendars = await this.calendarRepository.findCalendarByTenant(tenantId);
    const defaultCalendar = calendars[0] || { is24x7: true } as any;
    const holidays = defaultCalendar.id ? await this.calendarRepository.findHolidaysByCalendar(tenantId, defaultCalendar.id) : [];

    const escalatedTasks: any[] = [];
    const now = new Date();

    for (const task of activeTasks) {
      // Check EscalationEngine for any triggered actions
      const results = this.escalationEngine.evaluate(task, rules);
      
      // Calculate SLA percentage
      let slaPercentage = 0;
      if (task.slaMinutes > 0 && task.startedAt) {
        const consumed = SlaEngine.calculateConsumedSlaMinutes(task, defaultCalendar, holidays, now);
        slaPercentage = Math.round((consumed / task.slaMinutes) * 100);
      } else if (task.slaMinutes > 0 && !task.startedAt) {
        // If not started, SLA might be counting from creation depending on your rules.
        // The spec usually counts SLA from assignment or start.
      }

      // We determine status badge
      let statusBadge = 'none';
      if (slaPercentage >= 100 || results.length > 0) {
        statusBadge = 'red';
      } else if (slaPercentage >= 90) {
        statusBadge = 'orange';
      } else if (slaPercentage >= 70) {
        statusBadge = 'amber';
      }

      if (statusBadge !== 'none') {
        // Find WO to get title/details
        const wo = await this.workOrderRepository.findById(tenantId, task.workOrderId);
        escalatedTasks.push({
          taskId: task.id,
          workOrderId: task.workOrderId,
          title: wo ? wo.title : task.name,
          priority: wo ? wo.priority : 'medium',
          slaPercentage,
          status: statusBadge,
          triggers: results.map(r => r.action),
          assignedRole: task.assignedRole
        });
      }
    }

    // Sort by most breached
    return escalatedTasks.sort((a, b) => b.slaPercentage - a.slaPercentage);
  }
}
