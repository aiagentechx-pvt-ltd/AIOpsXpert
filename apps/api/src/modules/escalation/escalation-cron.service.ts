import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { 
  ESCALATION_RULE_REPOSITORY, 
  TASK_REPOSITORY,
  EscalationRuleRepository,
  TaskRepository,
  EVENT_BUS,
  WoTaskStatus,
  EscalationActionType,
  WoTask,
  StandardEventType,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository
} from '@aiopsxpert/domain';
import { EscalationEngine } from '@aiopsxpert/workflow';
import { EventBus } from '@aiopsxpert/event-bus';
import { DistributedLockService, type LockHandle } from '@aiopsxpert/database';
import { MetricsService } from '../../common/metrics/metrics.service';
import { JOB, isBullDriver } from '../../scheduler/scheduler.constants';

const LOCK_KEY = 'escalation-eval-global';
const JOB_LABEL = 'escalation';

@Injectable()
export class EscalationCronService {
  private readonly logger = new Logger(EscalationCronService.name);

  constructor(
    @Inject(ESCALATION_RULE_REPOSITORY)
    private readonly ruleRepository: EscalationRuleRepository,
    @Inject(TASK_REPOSITORY)
    private readonly taskRepository: TaskRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly escalationEngine: EscalationEngine,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
    private readonly lockService: DistributedLockService,
    private readonly metrics: MetricsService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async evaluateEscalations() {
    if (isBullDriver(JOB.escalationEvaluate)) return; // BullMQ owns this slot
    const lock = await this.lockService.tryAcquireLock(LOCK_KEY);
    if (!lock) {
      this.metrics.cronLockContended.inc({ job: JOB_LABEL });
      return;
    }
    this.metrics.cronLockAcquired.inc({ job: JOB_LABEL });
    await this.doEvaluate(lock);
  }

  /**
   * Entry point for the BullMQ MaintenanceJobsProcessor. BullMQ owns dedupe
   * via jobId, so no PG advisory lock here.
   */
  async runOnce(): Promise<void> {
    await this.doEvaluate(null);
  }

  private async doEvaluate(lock: LockHandle | null): Promise<void> {
    this.logger.log('Starting Escalation Matrix evaluation...');

    try {
      const tenants = await this.tenantConfigRepo.findAll();
      for (const tenant of tenants) {
        const tenantId = tenant.tenantId;
        const rules = await this.ruleRepository.findActive(tenantId);
        if (rules.length === 0) continue;

      // Query open tasks using raw SQL or QueryBuilder for performance
      // Here we simulate fetching open tasks. In a true NestJS/TypeORM app, we would map the row.
      const rawTasks = await this.dataSource.query(
        `SELECT id FROM wo_task WHERE "tenantId" = $1 AND status NOT IN ($2, $3) LIMIT 100`,
        [tenantId, WoTaskStatus.Completed, WoTaskStatus.UnableToFix]
      );

      for (const row of rawTasks) {
        const task = await this.taskRepository.findTaskById(tenantId, row.id);
        if (!task) continue;

        const results = this.escalationEngine.evaluate(task, rules);

        for (const result of results) {
          this.logger.warn(`Task ${result.taskId} escalated! Rule: ${result.ruleId}, Action: ${result.action}`);
          
          this.eventBus.publish({
            tenantId,
            eventType: StandardEventType.TaskEscalated,
            sourceSystem: 'EscalationEngine',
            payload: {
              taskId: result.taskId,
              ruleId: result.ruleId,
              action: result.action,
              notifyUserIds: result.notifyUserIds
            }
          });

          if (result.action === EscalationActionType.Reassign) {
             this.logger.log(`Requesting reassignment for Task ${result.taskId}`);
             // Trigger AssignmentEngine integration here
          }
        }
        }
      }
    } catch (e) {
      this.logger.error('Failed to evaluate escalations', e);
    } finally {
      if (lock) {
        await this.lockService.releaseLock(lock);
      }
    }
  }
}

