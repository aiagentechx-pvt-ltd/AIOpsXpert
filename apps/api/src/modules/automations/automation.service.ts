import { Injectable, Inject } from '@nestjs/common';
import {
  AUTOMATION_RULE_REPOSITORY,
  AutomationRuleRepository,
  AutomationTriggerEvent,
  AutomationRule,
  TenantContext,
  EntityNotFoundError,
  ValidationError,
} from '@aiopsxpert/domain';
import { CreateAutomationRuleRequest, UpdateAutomationRuleRequest } from '@aiopsxpert/api-contracts';

@Injectable()
export class AutomationService {
  constructor(
    @Inject(AUTOMATION_RULE_REPOSITORY)
    private readonly automationRepository: AutomationRuleRepository,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  private static readonly MAX_ACTIVE_RULES = 50;

  async createRule(request: CreateAutomationRuleRequest): Promise<AutomationRule> {
    const tenantId = this.tenantId;

    const activeCount = await this.automationRepository.countActiveByTenant(tenantId);
    if (activeCount >= AutomationService.MAX_ACTIVE_RULES) {
      throw new ValidationError(
        `Cannot create rule: tenant has reached the limit of ${AutomationService.MAX_ACTIVE_RULES} active automation rules`
      );
    }

    const rule: AutomationRule = {
      id: '',
      tenantId,
      name: request.name,
      isActive: true,
      triggerEvent: request.triggerEvent,
      conditions: request.conditions,
      actions: request.actions,
      createdBy: request.createdBy,
      createdAt: new Date(),
      executionCount: 0,
    };
    return this.automationRepository.create(rule);
  }

  async listRules(): Promise<AutomationRule[]> {
    return this.automationRepository.findByTenant(this.tenantId);
  }

  async getRuleById(id: string): Promise<AutomationRule> {
    const rule = await this.automationRepository.findById(this.tenantId, id);
    if (!rule) {
      throw new EntityNotFoundError('AutomationRule', id);
    }
    return rule;
  }

  async updateRule(id: string, request: UpdateAutomationRuleRequest): Promise<AutomationRule> {
    const existingRule = await this.getRuleById(id);
    return this.automationRepository.update(this.tenantId, id, request);
  }

  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await this.getRuleById(id);
    await this.automationRepository.toggleActive(this.tenantId, id, isActive);
  }

  async getRulesByEvent(event: AutomationTriggerEvent): Promise<AutomationRule[]> {
    return this.automationRepository.findByTriggerEvent(this.tenantId, event);
  }
}
