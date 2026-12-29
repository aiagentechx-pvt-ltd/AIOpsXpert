import { Between, Repository } from 'typeorm';
import {
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  ContractCreditEvent,
  ContractCreditEventRepository,
  ContractCreditRecomputePatch,
  ContractCreditStatus,
  ContractCreditStatusPatch,
  CreateContractCreditEventInput,
} from '@aiopsxpert/domain';
import { ContractCreditEventEntity } from '../entities/contract.entity';

export class TypeOrmContractCreditEventRepository implements ContractCreditEventRepository {
  constructor(private readonly repo: Repository<ContractCreditEventEntity>) {}

  async create(input: CreateContractCreditEventInput): Promise<ContractCreditEvent> {
    const entity = this.repo.create({
      tenantId: input.tenantId,
      contractId: input.contractId,
      assetId: input.assetId,
      workOrderId: input.workOrderId,
      downtimeEventId: input.downtimeEventId,
      trigger: input.trigger,
      breachStartedAt: input.breachStartedAt,
      breachEndedAt: input.breachEndedAt,
      breachMinutes: input.breachMinutes,
      creditModel: input.creditModel,
      creditAmount: input.creditAmount,
      currencyCode: input.currencyCode,
      status: input.status ?? ContractCreditStatus.Earned,
      notes: input.notes,
      computationVersion: input.computationVersion,
      computedAt: new Date(),
    });
    const saved = await this.repo.save(entity);
    return this.toModel(saved);
  }

  async findById(tenantId: string, id: string): Promise<ContractCreditEvent | null> {
    const entity = await this.repo.findOne({
      where: { id, tenantId, isDeleted: false },
    });
    return entity ? this.toModel(entity) : null;
  }

  async findOpenForWorkOrder(tenantId: string, contractId: string, workOrderId: string): Promise<ContractCreditEvent | null> {
    const entity = await this.repo.findOne({
      where: { tenantId, contractId, workOrderId, isDeleted: false },
    });
    return entity ? this.toModel(entity) : null;
  }

  async listByContract(
    tenantId: string,
    contractId: string,
    filter?: { status?: ContractCreditStatus; from?: Date; to?: Date },
  ): Promise<ContractCreditEvent[]> {
    const where: Record<string, unknown> = { tenantId, contractId, isDeleted: false };
    if (filter?.status) where.status = filter.status;
    if (filter?.from && filter?.to) {
      where.breachStartedAt = Between(filter.from, filter.to);
    }
    const entities = await this.repo.find({
      where,
      order: { breachStartedAt: 'DESC' },
    });
    return entities.map((e) => this.toModel(e));
  }

  async listByAsset(tenantId: string, assetId: string): Promise<ContractCreditEvent[]> {
    const entities = await this.repo.find({
      where: { tenantId, assetId, isDeleted: false },
      order: { breachStartedAt: 'DESC' },
    });
    return entities.map((e) => this.toModel(e));
  }

  async sumEarnedInWindow(tenantId: string, contractId: string, windowStart: Date, windowEnd: Date): Promise<number> {
    const result = await this.repo
      .createQueryBuilder('cce')
      .select('COALESCE(SUM(cce.credit_amount), 0)', 'sum')
      .where('cce.tenant_id = :tenantId', { tenantId })
      .andWhere('cce.contract_id = :contractId', { contractId })
      .andWhere('cce.is_deleted = false')
      .andWhere('cce.status != :voidStatus', { voidStatus: ContractCreditStatus.Void })
      .andWhere('cce.breach_started_at BETWEEN :start AND :end', {
        start: windowStart,
        end: windowEnd,
      })
      .getRawOne<{ sum: string | number }>();
    return Number(result?.sum ?? 0);
  }

  async updateStatus(
    tenantId: string,
    { id, expectedStatus }: { id: string; expectedStatus: ContractCreditStatus },
    patch: ContractCreditStatusPatch,
  ): Promise<ContractCreditEvent | null> {
    return this.updateWhere({ tenantId, id, status: expectedStatus }, patch);
  }

  async updateForRecompute(tenantId: string, id: string, patch: ContractCreditRecomputePatch): Promise<ContractCreditEvent> {
    const updated = await this.updateWhere({ tenantId, id }, { ...patch, recomputedAt: new Date() });
    if (!updated) {
      throw new Error(`ContractCreditEvent ${id} not found for tenant ${tenantId}`);
    }
    return updated;
  }

  async updateEarnedForRecompute(
    tenantId: string,
    id: string,
    patch: ContractCreditRecomputePatch,
  ): Promise<ContractCreditEvent | null> {
    return this.updateWhere({ tenantId, id, status: ContractCreditStatus.Earned }, { ...patch, recomputedAt: new Date() });
  }

  /** Writes only the given fields, so that it undoes nothing that was saved meanwhile. Answers null when no credit matches. */
  private async updateWhere(
    condition: { tenantId: string; id: string; status?: ContractCreditStatus },
    changes: Partial<ContractCreditRecomputePatch & ContractCreditStatusPatch & { recomputedAt: Date }>,
  ): Promise<ContractCreditEvent | null> {
    const { tenantId, id } = condition;
    // One transaction, so that nobody else changes the credit before it is read back.
    const entity = await this.repo.manager.transaction(async (manager) => {
      const result = await manager.update(ContractCreditEventEntity, { ...condition, isDeleted: false }, changes);
      return result.affected === 1 ? manager.findOneBy(ContractCreditEventEntity, { id, tenantId }) : null;
    });
    return entity ? this.toModel(entity) : null;
  }

  private toModel(e: ContractCreditEventEntity): ContractCreditEvent {
    return {
      id: e.id,
      tenantId: e.tenantId,
      contractId: e.contractId,
      assetId: e.assetId,
      workOrderId: e.workOrderId,
      downtimeEventId: e.downtimeEventId,
      trigger: e.trigger,
      breachStartedAt: e.breachStartedAt,
      breachEndedAt: e.breachEndedAt,
      breachMinutes: e.breachMinutes,
      creditModel: e.creditModel,
      creditAmount: Number(e.creditAmount),
      currencyCode: e.currencyCode,
      status: e.status,
      notes: e.notes,
      claimedBy: e.claimedBy,
      claimedAt: e.claimedAt,
      appliedInvoiceRef: e.appliedInvoiceRef,
      computationVersion: e.computationVersion,
      computedAt: e.computedAt,
      recomputedAt: e.recomputedAt,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }
}

// Wired in app.module.ts via useFactory: (repo) => new TypeOrmContractCreditEventRepository(repo)
export { CONTRACT_CREDIT_EVENT_REPOSITORY };
