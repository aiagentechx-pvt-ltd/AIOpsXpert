import { Between, Repository } from 'typeorm';
import {
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  ContractCreditEvent,
  ContractCreditEventRepository,
  ContractCreditRecomputePatch,
  ContractCreditStatus,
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

  async findOpenForWorkOrder(
    tenantId: string,
    contractId: string,
    workOrderId: string,
  ): Promise<ContractCreditEvent | null> {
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

  async sumEarnedInWindow(
    tenantId: string,
    contractId: string,
    windowStart: Date,
    windowEnd: Date,
  ): Promise<number> {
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
    id: string,
    patch: {
      status?: ContractCreditStatus;
      notes?: string;
      claimedBy?: string;
      claimedAt?: Date;
      appliedInvoiceRef?: string;
    },
  ): Promise<ContractCreditEvent> {
    const existing = await this.repo.findOne({ where: { id, tenantId, isDeleted: false } });
    if (!existing) {
      throw new Error(`ContractCreditEvent ${id} not found for tenant ${tenantId}`);
    }
    if (patch.status !== undefined) existing.status = patch.status;
    if (patch.notes !== undefined) existing.notes = patch.notes;
    if (patch.claimedBy !== undefined) existing.claimedBy = patch.claimedBy;
    if (patch.claimedAt !== undefined) existing.claimedAt = patch.claimedAt;
    if (patch.appliedInvoiceRef !== undefined) existing.appliedInvoiceRef = patch.appliedInvoiceRef;
    const saved = await this.repo.save(existing);
    return this.toModel(saved);
  }

  async updateForRecompute(
    tenantId: string,
    id: string,
    patch: ContractCreditRecomputePatch,
  ): Promise<ContractCreditEvent> {
    const existing = await this.repo.findOne({ where: { id, tenantId, isDeleted: false } });
    if (!existing) {
      throw new Error(`ContractCreditEvent ${id} not found for tenant ${tenantId}`);
    }
    existing.breachEndedAt = patch.breachEndedAt ?? existing.breachEndedAt;
    existing.breachMinutes = patch.breachMinutes;
    existing.creditAmount = patch.creditAmount;
    existing.computationVersion = patch.computationVersion;
    existing.recomputedAt = new Date();
    const saved = await this.repo.save(existing);
    return this.toModel(saved);
  }

  async updateEarnedForRecompute(
    tenantId: string,
    id: string,
    patch: ContractCreditRecomputePatch,
  ): Promise<ContractCreditEvent | null> {
    // One transaction, so that nobody else changes the credit before it is read back.
    const entity = await this.repo.manager.transaction(async (manager) => {
      const result = await manager.update(
        ContractCreditEventEntity,
        { id, tenantId, status: ContractCreditStatus.Earned, isDeleted: false },
        { ...patch, recomputedAt: new Date() },
      );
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
