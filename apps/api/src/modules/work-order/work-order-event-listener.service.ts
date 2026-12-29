import { Injectable, OnModuleInit, Inject, Logger, Optional } from '@nestjs/common';
import {
  EVENT_BUS,
  EventBus,
  IntegrationEvent,
  JsaRiskLevel,
  JsaStatus,
  StandardEventType,
  WORK_ORDER_REPOSITORY,
  WorkOrderPriority,
  WorkOrderRepository,
  WorkOrderType,
  WORKFLOW_ENGINE,
} from '@aiopsxpert/domain';
import { WorkflowEngine } from '@aiopsxpert/workflow';
// Ids are plain uuids, never createId('<prefix>'): the tables written here store id as uuid.
import { createId } from '@aiopsxpert/utils';
import { AiSuggestionService } from '../ai-suggestions/ai-suggestion.service';
import { EhsService } from '../ehs/ehs.service';

/**
 * Subscribes to domain events that require automatic work-order creation.
 *
 *   OeeThresholdBreached    → Maintenance review WO (Medium priority, direct — OEE tenant, no AI gate needed)
 *   PredictiveRiskDetected  → AiSuggestion (create_work_order) — goes through governance;
 *                             auto-executes for manufacturing tenants with permissive policy,
 *                             lands in approval inbox for hospital/pharma tenants.
 *
 * A work order belongs to a site: either of these two events without one creates nothing and is logged.
 */
@Injectable()
export class WorkOrderEventListenerService implements OnModuleInit {
  private readonly logger = new Logger(WorkOrderEventListenerService.name);

  constructor(
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly workOrderRepo: WorkOrderRepository,
    @Inject(WORKFLOW_ENGINE) private readonly workflow: WorkflowEngine,
    private readonly aiSuggestionService: AiSuggestionService,
    @Optional() private readonly ehsService?: EhsService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(StandardEventType.OeeThresholdBreached, this.onOeeBreached.bind(this));
    this.eventBus.subscribe(StandardEventType.PredictiveRiskDetected, this.onPredictiveRisk.bind(this));
    this.eventBus.subscribe('WorkOrderCreated', this.onWorkOrderCreated.bind(this));
  }

  private async onOeeBreached(event: any): Promise<void> {
    const { tenantId, payload } = event;
    const { assetId, siteId, consecutiveShifts, averageOee } = payload;
    if (!siteId) {
      this.warnMissingSite(event);
      return;
    }

    const title = `Maintenance Review — OEE below ${payload.threshold}% for ${consecutiveShifts} consecutive shifts`;
    const description =
      `Average OEE: ${averageOee.toFixed(1)}%. ` +
      `Automatically triggered after ${consecutiveShifts} consecutive shifts below the ${payload.threshold}% threshold. ` +
      `Please review machine condition, lubrication, and part wear.`;

    try {
      await this.createSystemWorkOrder({
        tenantId,
        assetId,
        siteId,
        title,
        description,
        type: WorkOrderType.Maintenance,
        priority: WorkOrderPriority.Medium,
        createdBy: 'system:oee-monitor',
      });
      this.logger.log(`Auto-created maintenance review WO for asset ${assetId} (low OEE trigger)`);
    } catch (err) {
      this.logger.error(`Failed to auto-create OEE maintenance WO for asset ${assetId}`, err);
    }
  }

  /**
   * Predictive risk events now flow through the AI governance layer.
   * The AiSuggestionService evaluates the per-tenant policy and either:
   *   - auto-executes the WO creation (manufacturing tenants with permissive policy)
   *   - places it in the approval inbox (hospital/pharma tenants with requiresApproval=true)
   */
  private async onPredictiveRisk(event: any): Promise<void> {
    const { tenantId, payload } = event;
    const { assetId, risk, siteId } = payload;
    if (!siteId) {
      this.warnMissingSite(event);
      return;
    }

    const pct = Math.round((risk?.probabilityOfFailure ?? 0) * 100);
    const confidence = risk?.probabilityOfFailure ?? 0;

    const title = `Predictive Maintenance — ${pct}% failure probability detected`;
    const description =
      `Predictive analysis has flagged asset ${assetId} with a ${pct}% probability of failure. ` +
      `${risk?.failureMode ? `Likely mode: ${risk.failureMode}. ` : ''}` +
      `Recommended action: inspect and service before next scheduled shift.`;

    try {
      await this.aiSuggestionService.propose({
        suggestionType: 'create_work_order',
        sourceModelKey: 'predictive-engine',
        confidence,
        assetId,
        payload: {
          title,
          description,
          type: WorkOrderType.Predictive,
          priority: WorkOrderPriority.High,
          assetId,
          siteId,
        },
        explanation:
          `Predictive engine detected ${pct}% failure probability for asset ${assetId}. ` +
          `${risk?.failureMode ? `Failure mode: ${risk.failureMode}.` : ''}`,
        rollbackPolicy: 'cancel_work_order',
      });
      this.logger.log(
        `AI suggestion proposed for predictive risk on asset ${assetId} (confidence: ${confidence.toFixed(2)})`,
      );
    } catch (err) {
      this.logger.error(`Failed to propose AI suggestion for asset ${assetId}`, err);
    }
  }

  /**
   * Auto-attach a draft JSA when a high-priority WO is created for a critical asset.
   * Per months-4-9 Month 6 EHS spec: "when a WO is high-priority + critical asset,
   * auto-attach a JSA template."
   */
  private async onWorkOrderCreated(event: any): Promise<void> {
    if (!this.ehsService) return;

    const { tenantId, payload } = event;
    const { workOrderId, priority, assetId, title } = payload;

    const isCriticalPriority =
      priority === WorkOrderPriority.Critical || priority === WorkOrderPriority.High;

    if (!isCriticalPriority || !assetId) return;

    try {
      await this.ehsService.createJsa({
        title: `JSA — ${title ?? 'High-Priority Work Order'}`,
        workDescription: `Pre-task safety analysis for work order ${workOrderId}. Complete all hazard assessments before starting work.`,
        linkedWorkOrderId: workOrderId,
        linkedAssetId: assetId,
        requiredPpe: ['safety-glasses', 'gloves', 'safety-boots'],
        hazards: [
          {
            jobStep: 'Equipment isolation (LOTO)',
            potentialHazard: 'Uncontrolled energy release',
            riskLevel: JsaRiskLevel.High,
            controlMeasure: 'Apply Lockout/Tagout per local LOTO procedure before touching any component',
          },
          {
            jobStep: 'Task execution',
            potentialHazard: 'Contact with moving parts or hot surfaces',
            riskLevel: JsaRiskLevel.Medium,
            controlMeasure: 'Verify zero energy state; use appropriate PPE; maintain 2-person awareness',
          },
        ],
      });
      this.logger.log(`Auto-attached draft JSA to high-priority WO ${workOrderId} for asset ${assetId}`);
    } catch (err) {
      this.logger.error(`Failed to auto-attach JSA to WO ${workOrderId}`, err);
    }
  }

  private warnMissingSite({ eventType, tenantId, payload }: IntegrationEvent): void {
    this.logger.warn(
      `${eventType} for asset ${payload.assetId} names no site: no work order or suggestion is created (tenant ${tenantId})`,
    );
  }

  private async createSystemWorkOrder(params: {
    tenantId: string;
    assetId: string;
    siteId: string;
    title: string;
    description: string;
    type: WorkOrderType;
    priority: WorkOrderPriority;
    createdBy: string;
  }): Promise<void> {
    const { tenantId, assetId, siteId, title, description, type, priority, createdBy } = params;

    const created = this.workflow.createWorkOrder({
      tenantId,
      siteId,
      title,
      description,
      type,
      priority,
      createdBy,
      startAsDraft: true,
    });

    const saved = await this.workOrderRepo.saveWorkOrder(created.workOrder);

    if (assetId) {
      await this.workOrderRepo.saveWorkOrderAsset({
        id: createId(),
        tenantId,
        workOrderId: saved.id,
        assetId,
      });
    }
  }
}
