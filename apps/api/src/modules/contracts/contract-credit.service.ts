import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import {
  ASSET_REPOSITORY,
  Asset,
  AssetRepository,
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  ContractCreditEvent,
  ContractCreditEventRepository,
  ContractCreditRecomputePatch,
  ContractCreditStatus,
  ContractCreditStatusPatch,
  ContractCreditTrigger,
  EntityNotFoundError,
  EVENT_BUS,
  EventBus,
  IntegrationEvent,
  InvalidStatusError,
  PROCUREMENT_REPOSITORY,
  ProcurementRepository,
  ServiceContract,
  StandardEventType,
} from '@aiopsxpert/domain';
import { ContractCreditEngine, type ContractCreditAssetSnapshot } from '@aiopsxpert/billing';

interface CreditSource {
  contract: ServiceContract;
  asset: Asset;
}

interface Breach {
  trigger: ContractCreditTrigger;
  breachStartedAt: Date;
  breachEndedAt?: Date;
  breachMinutes: number;
}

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

  async processBreachCredit(
    input: Breach & { tenantId: string; assetId: string; workOrderId?: string },
  ): Promise<ContractCreditEvent | null> {
    const { tenantId, assetId, workOrderId } = input;

    const asset = await this.assetRepo.findById(tenantId, assetId);
    if (!asset?.ownershipContractRef) return null;

    const contract = await this.procurementRepo.findContractById(tenantId, asset.ownershipContractRef);
    if (!contract?.isActive) return null;

    if (workOrderId) {
      const existing = await this.creditRepo.findOpenForWorkOrder(tenantId, contract.id, workOrderId);
      // findOpenForWorkOrder returns a credit in any status, but only an earned one may still change.
      if (existing && existing.status !== ContractCreditStatus.Earned) {
        this.warnCreditUnchanged(existing, input.breachMinutes);
        return existing;
      }
      if (existing) {
        return this.recomputeEarned(existing, { contract, asset }, input);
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

  /** Returns null when the credit was deleted since it was read. */
  private async recomputeEarned(
    existing: ContractCreditEvent,
    source: CreditSource,
    breach: Breach,
  ): Promise<ContractCreditEvent | null> {
    const { tenantId, id } = existing;
    const patch = await this.computeRecomputePatch(existing, source, breach);

    const updated = await this.creditRepo.updateEarnedForRecompute(tenantId, id, patch);
    if (updated) {
      this.publishRecomputed(existing, updated);
      return updated;
    }

    // The credit is no longer earned, or was deleted, since it was read.
    const current = await this.creditRepo.findById(tenantId, id);
    if (current) this.warnCreditUnchanged(current, breach.breachMinutes);
    return current;
  }

  private async computeRecomputePatch(
    existing: ContractCreditEvent,
    { contract, asset }: CreditSource,
    breach: Breach,
  ): Promise<ContractCreditRecomputePatch> {
    const { tenantId } = existing;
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
      trigger: breach.trigger,
      breachStartedAt: breach.breachStartedAt,
      breachEndedAt: breach.breachEndedAt,
      breachMinutes: breach.breachMinutes,
      existingEarnedInWindow: existingEarned,
      now,
    });

    return {
      breachEndedAt: breach.breachEndedAt,
      breachMinutes: breach.breachMinutes,
      creditAmount: result.eligible ? result.creditAmount : 0,
      computationVersion: result.computationVersion,
    };
  }

  private publishRecomputed(previous: ContractCreditEvent, updated: ContractCreditEvent): void {
    void this.eventBus.publish({
      tenantId: updated.tenantId,
      eventType: StandardEventType.ContractCreditRecomputed,
      sourceSystem: 'ContractCreditService',
      payload: {
        creditEventId: updated.id,
        contractId: updated.contractId,
        previousAmount: previous.creditAmount,
        newAmount: updated.creditAmount,
      },
    });
  }

  private warnCreditUnchanged(credit: ContractCreditEvent, reportedMinutes: number): void {
    this.logger.warn(
      `Credit ${credit.id} (tenant ${credit.tenantId}) is ${credit.status}, so a repeated breach leaves it unchanged (${credit.breachMinutes} minutes recorded, ${reportedMinutes} reported)`,
    );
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

    const recomputePatch = await this.computeRecomputePatch(
      existing,
      { contract, asset },
      {
        breachMinutes: patch.breachMinutes,
        breachEndedAt: patch.breachEndedAt,
        trigger: existing.trigger,
        breachStartedAt: existing.breachStartedAt,
      },
    );
    const updated = await this.creditRepo.updateForRecompute(tenantId, creditId, recomputePatch);
    this.publishRecomputed(existing, updated);
    return updated;
  }

  async claim(tenantId: string, creditId: string, claimedBy: string): Promise<ContractCreditEvent> {
    const existing = await this.creditRepo.findById(tenantId, creditId);
    if (!existing) throw new EntityNotFoundError('ContractCreditEvent', creditId);
    if (existing.status !== ContractCreditStatus.Earned) {
      throw new InvalidStatusError('ContractCreditEvent', existing.status, 'claim');
    }
    const updated = await this.changeStatus(existing, 'claim', {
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
    const updated = await this.changeStatus(existing, 'dispute', {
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
      throw new InvalidStatusError('ContractCreditEvent', existing.status, 'void');
    }
    const updated = await this.changeStatus(existing, 'void', {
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

  /** Throws when the status of the credit changed since it was read, so that a second change never undoes the first. */
  private async changeStatus(
    credit: ContractCreditEvent,
    action: string,
    patch: ContractCreditStatusPatch,
  ): Promise<ContractCreditEvent> {
    const { tenantId, id, status: expectedStatus } = credit;
    const updated = await this.creditRepo.updateStatus(tenantId, { id, expectedStatus }, patch);
    if (updated) return updated;

    const current = await this.getById(tenantId, id);
    throw new InvalidStatusError('ContractCreditEvent', current.status, action);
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
