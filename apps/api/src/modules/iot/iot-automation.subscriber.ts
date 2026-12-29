import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import {
  EVENT_BUS,
  EventBus,
  AUTOMATION_RULE_REPOSITORY,
  AutomationRuleRepository,
  WORK_ORDER_REPOSITORY,
  WorkOrderRepository,
  ASSET_REPOSITORY,
  AssetRepository,
  AutomationTriggerEvent,
  AutomationActionType,
  AutomationRule,
  WorkOrderType,
  WorkOrderPriority,
  StandardEventType,
  JsonObject,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';
import { AutomationEngine, WorkflowEngine } from '@aiopsxpert/workflow';

/**
 * Bridges IoT threshold breaches to the work-order pipeline.
 *
 * Listens to `SensorAlertTriggered` events emitted by `IoTIngestionService`,
 * evaluates automation rules with `triggerEvent === IotThresholdBreach`, and creates
 * a work order for each rule whose conditions match and whose action set includes
 * `create_wo`. The work order is created via the pure WorkflowEngine + repository
 * (no request scope needed), then republished as `WorkOrderCreated` so the rest of
 * the pipeline (assignment, SLA, audit) picks it up normally.
 *
 * Closes Sprint 1 DoD: "An automation rule 'power > 50 kW for 10 min' auto-creates a
 * work order assigned by the assignment engine."
 */
@Injectable()
export class IotAutomationSubscriber implements OnModuleInit {
  private readonly logger = new Logger(IotAutomationSubscriber.name);

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    @Inject(AUTOMATION_RULE_REPOSITORY) private readonly rules: AutomationRuleRepository,
    @Inject(WORK_ORDER_REPOSITORY) private readonly workOrders: WorkOrderRepository,
    @Inject(ASSET_REPOSITORY) private readonly assets: AssetRepository,
    private readonly automationEngine: AutomationEngine,
    private readonly workflowEngine: WorkflowEngine,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe('SensorAlertTriggered', (event) => this.handle(event as any));
    this.logger.log('Subscribed to SensorAlertTriggered for IoT automation rules');
  }

  private async handle(event: { tenantId: string; payload: JsonObject }) {
    try {
      const alert = (event.payload?.['alert'] ?? {}) as JsonObject;
      const tenantId = event.tenantId;
      const rules = await this.rules.findByTenant(tenantId);

      const candidate = rules.filter(
        (rule) => rule.isActive && rule.triggerEvent === AutomationTriggerEvent.IotThresholdBreach,
      );
      if (candidate.length === 0) return;

      // Build a flat evaluation context so rule authors can write conditions like
      // `assetId = X`, `severity = critical`, `readingType = active_power_kw`,
      // `value > 50`.
      const evalContext: JsonObject = {
        assetId: alert['assetId'],
        deviceId: alert['deviceId'],
        readingType: alert['readingType'] ?? alert['alertType'],
        severity: alert['severity'],
        value: alert['reading'] ?? alert['value'],
        threshold: alert['threshold'],
        alertType: alert['alertType'],
        rawPayload: event.payload,
      };

      const matched = candidate.filter((rule) =>
        this.automationEngine.evaluateConditions(rule.conditions, evalContext),
      );
      if (matched.length === 0) return;

      for (const rule of matched) {
        await this.executeRule(tenantId, rule, evalContext);
      }
    } catch (err) {
      this.logger.error(
        `Failed to evaluate IoT automation for sensor alert: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async executeRule(tenantId: string, rule: AutomationRule, ctx: JsonObject): Promise<void> {
    const createWoAction = rule.actions.find((action) => action.type === AutomationActionType.CreateWo);
    if (!createWoAction) return;

    const assetId = ctx['assetId'] as string | undefined;
    if (!assetId) {
      this.logger.warn(`Rule ${rule.id} matched but alert lacks assetId — skipping`);
      return;
    }

    const asset = await this.assets.findById(tenantId, assetId);
    if (!asset) {
      this.logger.warn(`Rule ${rule.id} matched but asset ${assetId} not found — skipping`);
      return;
    }

    const config = (createWoAction.config ?? {}) as JsonObject;
    const severity = (ctx['severity'] as string) ?? 'warning';

    const bundle = this.workflowEngine.createWorkOrder({
      tenantId,
      siteId: asset.siteId ?? (config['siteId'] as string),
      title:
        (config['title'] as string) ??
        `IoT Threshold Breach — ${ctx['readingType'] ?? 'sensor'} ${ctx['value'] ?? ''}`,
      description:
        (config['description'] as string) ??
        `Auto-created by rule "${rule.name}" after a ${severity} threshold breach. ` +
          `Asset ${assetId} reported ${ctx['readingType']} = ${ctx['value']} (threshold ${ctx['threshold']}).`,
      type: (config['workOrderType'] as WorkOrderType) ?? WorkOrderType.Breakdown,
      priority:
        (config['priority'] as WorkOrderPriority) ??
        (severity === 'critical' ? WorkOrderPriority.Critical : WorkOrderPriority.High),
      createdBy: 'automation:iot',
    } as any);

    await this.workOrders.saveWorkOrder(bundle.workOrder);
    await this.workOrders.saveWorkOrderHistory(bundle.history);
    await this.workOrders.saveWorkOrderAsset({
      // Ids are plain uuids, never createId('<prefix>'): the work_order_asset table stores id as uuid.
      id: createId(),
      tenantId,
      workOrderId: bundle.workOrder.id,
      assetId,
    } as any);

    await this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.WorkOrderCreated,
      sourceSystem: 'IoTAutomation',
      payload: {
        workOrderId: bundle.workOrder.id,
        type: bundle.workOrder.type,
        priority: bundle.workOrder.priority,
        ruleId: rule.id,
        ruleName: rule.name,
        assetId,
      },
    });

    this.logger.log(
      `IoT rule '${rule.name}' auto-created work order ${bundle.workOrder.id} for asset ${assetId}`,
    );
  }
}
