import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import {
  EVENT_BUS,
  EventBus,
  StandardEventType,
  AUTOMATION_RULE_REPOSITORY,
  AutomationRuleRepository,
  TenantContext,
  AUTOMATION_ENGINE,
} from '@aiopsxpert/domain';
import { AutomationEngine } from '@aiopsxpert/workflow';

@Injectable()
export class AutomationEventHandlerService implements OnModuleInit {
  private readonly logger = new Logger(AutomationEventHandlerService.name);

  constructor(
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Inject(AUTOMATION_RULE_REPOSITORY)
    private readonly ruleRepository: AutomationRuleRepository,
    @Inject(AUTOMATION_ENGINE) private readonly automationEngine: AutomationEngine
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(StandardEventType.WorkOrderCreated, this.handleEvent.bind(this));
    this.eventBus.subscribe(StandardEventType.WorkOrderStatusChanged, this.handleEvent.bind(this));
    this.eventBus.subscribe('AssetDowntimeStarted', this.handleEvent.bind(this));
    this.logger.log('Subscribed to EventBus for automation rules');
  }

  private async handleEvent(event: any) {
    try {
      this.logger.debug(`Evaluating automations for event: ${event.eventType}`);

      const sourceRuleId =
        typeof event.payload?.sourceRuleId === 'string' ? event.payload.sourceRuleId : undefined;

      const rules = await this.ruleRepository.findByTenant(event.tenantId);
      const activeRules = rules.filter((r) => r.isActive && r.triggerEvent === event.eventType);

      for (const rule of activeRules) {
        if (sourceRuleId === rule.id) {
          this.logger.warn(
            `circular_automation_blocked rule=${rule.id} name=${rule.name} event=${event.eventType}`
          );
          continue;
        }

        const isMatch = this.automationEngine.evaluateConditions(rule.conditions, event.payload);
        if (isMatch) {
          this.logger.log(`Rule matched: ${rule.name}. Executing actions.`);
          await this.automationEngine.executeActions(rule.actions, event.payload, event.tenantId, rule.id);
        }
      }
    } catch (error) {
      this.logger.error(`Failed to handle automation event: ${error}`);
    }
  }
}
