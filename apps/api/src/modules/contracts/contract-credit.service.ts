import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import {
  ASSET_REPOSITORY,
  Asset,
  AssetRepository,
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  ContractCreditEvent,
  ContractCreditEventRepository,
  ContractCreditStatus,
  ContractCreditTrigger,
  EntityNotFoundError,
  EVENT_BUS,
  EventBus,
  IntegrationEvent,
  PROCUREMENT_REPOSITORY,
  ProcurementRepository,
  ServiceContract,
  StandardEventType,
} from '@aiopsxpert/domain';
import { ContractCreditEngine, type ContractCreditAssetSnapshot } from '@aiopsxpert/billing';

/**
 * Keeps the credits a vendor owes when a contract's SLA is breached.
 *
 * It listens for breach events from start-up, before any request. So it must not inject the
 * request-scoped TenantContext: Nest would then create it only for a request, and it would
 * never subscribe. The tenant comes from the event, or from the caller.
 */
@Injectable()
export class ContractCreditService implements OnModuleInit {
  private readonly logger = new Logger(ContractCreditService.name);

  constructor(
    @Inject(EVENT_BUS) private readonly eventBus: EventBus,
    @Inject(CONTRACT_CREDIT_EVENT_REPOSITORY)
    private readonly creditRepo: ContractCreditEventRepository,
    @Inject(PROCUREMENT_REPOSITORY)
    private readonly procurementRepo: ProcurementRepository,
    @Inject(ASSET_REPOSITORY) private readonly assetRepo: AssetRepository,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(StandardEventType.SlaBreached, this.onSlaBreached.bind(this));
  }

  private async onSlaBreached(event: IntegrationEvent): Promise<void> {
    const { tenantId, payload } = event;
    const p = payload as Record<string, unknown>;

    const assetId = p['assetId'] as string | undefined;
    const workOrderId = p['workOrderId'] as string | undefined;
    const breachMinutes = Number(p['breachMinutes'] ?? 0);
    const breachStartedAt = p['breachStartedAt'] ? new Date(p['breachStartedAt'] as string) : new Date();
    const breachEndedAt = p['breachEndedAt'] ? new Date(p['breachEndedAt'] as string) : undefined;

    if (!assetId || breachMinutes <= 0) return;

    try {
      await this.processBreachCredit({
        tenantId,
        assetId,
        workOrderId,
        trigger: ContractCreditTrigger.SlaBreached,
        breachStartedAt,
        breachEndedAt,
        breachMinutes,
      });
    } catch (err) {
      this.logger.error(`Failed to process SLA breach credit for asset ${assetId} (tenant ${tenantId})`, err);
    }
  }

  async processBreachCredit(input: {
    tenantId: string;
    assetId: string;
    workOrderId?: string;
    trigger: ContractCreditTrigger;
    breachStartedAt: Date;
    breachEndedAt?: Date;
    breachMinutes: number;
  }): Promise<ContractCreditEvent | null> {
    const { tenantId, assetId, workOrderId } = input;

    const asset = await this.assetRepo.findById(tenantId, assetId);
    if (!asset?.ownershipContractRef) return null;

    const contract = await this.procurementRepo.findContractById(tenantId, asset.ownershipContractRef);
    if (!contract?.isActive) return null;

    if (workOrderId) {
      const existing = await this.creditRepo.findOpenForWorkOrder(tenantId, contract.id, workOrderId);
      // findOpenForWorkOrder returns a credit in any status, but only an earned one may still change.
      if (existing && existing.status !== ContractCreditStatus.Earned) {
        this.logger.warn(
          `Credit ${existing.id} (tenant ${tenantId}) is ${existing.status}, so a repeated breach leaves it unchanged (${existing.breachMinutes} minutes recorded, ${input.breachMinutes} reported)`,
        );
        return existing;
      }
      if (existing) {
        return this.recomputeExisting(tenantId, existing, contract, asset, input);
      }
    }

    const now = new Date();
    const windowStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const windowEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const existingEarned = await this.creditRepo.sumEarnedInWindow(tenantId, contract.id, windowStart, windowEnd);

    const result = ContractCreditEngine.computeCredit({
      tenantId,
      asset: this.toAssetSnapshot(asset),
      contract,
      workOrderId,
      trigger: input.trigger,
      breachStartedAt: input.breachStartedAt,
      breachEndedAt: input.breachEndedAt,
      breachMinutes: input.breachMinutes,
      existingEarnedInWindow: existingEarned,
      now,
    });

    if (!result.eligible) {
      this.logger.debug(`Credit ineligible for asset ${assetId}: ${result.reason}`);
      return null;
    }

    const creditEvent = await this.creditRepo.create({
      tenantId,
      contractId: contract.id,
      assetId,
      workOrderId,
      trigger: input.trigger,
      breachStartedAt: input.breachStartedAt,
      breachEndedAt: input.breachEndedAt,
      breachMinutes: input.breachMinutes,
      creditModel: result.creditModel,
      creditAmount: result.creditAmount,
      currencyCode: result.currencyCode,
      status: ContractCreditStatus.Earned,
      computationVersion: result.computationVersion,
    });

    void this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.ContractCreditEarned,
      sourceSystem: 'ContractCreditService',
      payload: {
        creditEventId: creditEvent.id,
        contractId: contract.id,
        assetId,
        ...(workOrderId ? { workOrderId } : {}),
        creditAmount: creditEvent.creditAmount,
        currencyCode: creditEvent.currencyCode,
        creditModel: creditEvent.creditModel,
      },
    });

    this.logger.log(
      `Credit earned: ${creditEvent.creditAmount} ${creditEvent.currencyCode} for asset ${assetId} (contract ${contract.id})`,
    );
    return creditEvent;
  }

  private async recomputeExisting(
    tenantId: string,
    existing: ContractCreditEvent,
    contract: ServiceContract,
    asset: Asset,
    input: {
      breachMinutes: number;
      breachEndedAt?: Date;
      trigger: ContractCreditTrigger;
      breachStartedAt: Date;
    },
  ): Promise<ContractCreditEvent> {
    const now = new Date();
    const windowStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const windowEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const windowTotal = await this.creditRepo.sumEarnedInWindow(tenantId, contract.id, windowStart, windowEnd);
    const existingEarned = Math.max(0, windowTotal - existing.creditAmount);

    const result = ContractCreditEngine.computeCredit({
      tenantId,
      asset: this.toAssetSnapshot(asset),
      contract,
      workOrderId: existing.workOrderId,
      trigger: input.trigger,
      breachStartedAt: input.breachStartedAt,
      breachEndedAt: input.breachEndedAt,
      breachMinutes: input.breachMinutes,
      existingEarnedInWindow: existingEarned,
      now,
    });

    const updated = await this.creditRepo.updateForRecompute(tenantId, existing.id, {
      breachEndedAt: input.breachEndedAt,
      breachMinutes: input.breachMinutes,
      creditAmount: result.eligible ? result.creditAmount : 0,
      computationVersion: result.computationVersion,
    });

    void this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.ContractCreditRecomputed,
      sourceSystem: 'ContractCreditService',
      payload: {
        creditEventId: updated.id,
        contractId: contract.id,
        previousAmount: existing.creditAmount,
        newAmount: updated.creditAmount,
      },
    });

    return updated;
  }

  async manualRecompute(
    tenantId: string,
    creditId: string,
    patch: { breachMinutes: number; breachEndedAt?: Date },
  ): Promise<ContractCreditEvent> {
    const existing = await this.creditRepo.findById(tenantId, creditId);
    if (!existing) throw new EntityNotFoundError('ContractCreditEvent', creditId);

    const asset = await this.assetRepo.findById(tenantId, existing.assetId);
    if (!asset) throw new EntityNotFoundError('Asset', existing.assetId);

    const contract = await this.procurementRepo.findContractById(tenantId, existing.contractId);
    if (!contract) throw new EntityNotFoundError('ServiceContract', existing.contractId);

    return this.recomputeExisting(tenantId, existing, contract, asset, {
      breachMinutes: patch.breachMinutes,
      breachEndedAt: patch.breachEndedAt,
      trigger: existing.trigger,
      breachStartedAt: existing.breachStartedAt,
    });
  }

  async claim(tenantId: string, creditId: string, claimedBy: string): Promise<ContractCreditEvent> {
    const existing = await this.creditRepo.findById(tenantId, creditId);
    if (!existing) throw new EntityNotFoundError('ContractCreditEvent', creditId);
    if (existing.status !== ContractCreditStatus.Earned) {
      throw new Error(`Credit ${creditId} must be in 'earned' status to claim (current: ${existing.status})`);
    }
    const updated = await this.creditRepo.updateStatus(tenantId, creditId, {
      status: ContractCreditStatus.Claimed,
      claimedBy,
      claimedAt: new Date(),
    });
    void this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.ContractCreditClaimed,
      sourceSystem: 'ContractCreditService',
      payload: { creditEventId: creditId, contractId: existing.contractId, claimedBy },
    });
    return updated;
  }

  async dispute(tenantId: string, creditId: string, notes: string): Promise<ContractCreditEvent> {
    const existing = await this.creditRepo.findById(tenantId, creditId);
    if (!existing) throw new EntityNotFoundError('ContractCreditEvent', creditId);
    const updated = await this.creditRepo.updateStatus(tenantId, creditId, {
      status: ContractCreditStatus.Disputed,
      notes,
    });
    void this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.ContractCreditDisputed,
      sourceSystem: 'ContractCreditService',
      payload: { creditEventId: creditId, contractId: existing.contractId },
    });
    return updated;
  }

  async voidCredit(tenantId: string, creditId: string, notes?: string): Promise<ContractCreditEvent> {
    const existing = await this.creditRepo.findById(tenantId, creditId);
    if (!existing) throw new EntityNotFoundError('ContractCreditEvent', creditId);
    if (existing.status === ContractCreditStatus.Void) {
      throw new Error(`Credit ${creditId} is already void`);
    }
    const updated = await this.creditRepo.updateStatus(tenantId, creditId, {
      status: ContractCreditStatus.Void,
      notes,
    });
    void this.eventBus.publish({
      tenantId,
      eventType: StandardEventType.ContractCreditVoid,
      sourceSystem: 'ContractCreditService',
      payload: { creditEventId: creditId, contractId: existing.contractId },
    });
    return updated;
  }

  async listByContract(
    tenantId: string,
    contractId: string,
    filter?: { status?: ContractCreditStatus; from?: Date; to?: Date },
  ): Promise<ContractCreditEvent[]> {
    return this.creditRepo.listByContract(tenantId, contractId, filter);
  }

  async listByAsset(tenantId: string, assetId: string): Promise<ContractCreditEvent[]> {
    return this.creditRepo.listByAsset(tenantId, assetId);
  }

  async getById(tenantId: string, id: string): Promise<ContractCreditEvent> {
    const credit = await this.creditRepo.findById(tenantId, id);
    if (!credit) throw new EntityNotFoundError('ContractCreditEvent', id);
    return credit;
  }

  private toAssetSnapshot(asset: Asset): ContractCreditAssetSnapshot {
    return {
      id: asset.id,
      ownership: asset.ownership,
      ownershipContractRef: asset.ownershipContractRef,
    };
  }
}
