import {
  ASSET_REPOSITORY,
  AssetOwnership,
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  ContractCreditEvent,
  ContractCreditModel,
  ContractCreditStatus,
  ContractCreditTrigger,
  CreateContractCreditEventInput,
  EVENT_BUS,
  IntegrationEvent,
  IntegrationStatus,
  JsonObject,
  PROCUREMENT_REPOSITORY,
  StandardEventType,
  TenantContext,
} from '@aiopsxpert/domain';
import { INestApplicationContext, Logger, Module, Scope } from '@nestjs/common';
import { NestFactory, REQUEST } from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractCreditService } from './contract-credit.service';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';

const contract = {
  id: 'contract-1',
  tenantId: TENANT_A,
  isActive: true,
  creditModel: ContractCreditModel.DailyCreditAmount,
  creditUnitAmount: 500,
  currencyCode: 'INR',
};
// Tenant B has a contract with the same id, so only the asset can stop a credit for tenant B.
const contractOfTenantB = { ...contract, tenantId: TENANT_B };
const WORK_ORDER_ID = 'work-order-1';
const MINUTES_IN_TWO_DAYS = 2 * 24 * 60;
const leasedAsset = {
  id: 'asset-1',
  tenantId: TENANT_A,
  ownership: AssetOwnership.Leased,
  ownershipContractRef: contract.id,
};

/** The breach of `creditWithStatus`, reported again after it lasted longer. */
const longerBreach = {
  tenantId: TENANT_A,
  assetId: leasedAsset.id,
  workOrderId: WORK_ORDER_ID,
  trigger: ContractCreditTrigger.SlaBreached,
  breachStartedAt: new Date('2026-12-29T00:00:00Z'),
  breachMinutes: MINUTES_IN_TWO_DAYS,
};

/** A credit for the first day of a breach. */
function creditWithStatus(status: ContractCreditStatus): ContractCreditEvent {
  const createdAt = new Date('2026-12-29T00:00:00Z');
  return {
    id: 'credit-1',
    tenantId: TENANT_A,
    contractId: contract.id,
    assetId: leasedAsset.id,
    workOrderId: WORK_ORDER_ID,
    trigger: ContractCreditTrigger.SlaBreached,
    breachStartedAt: createdAt,
    breachMinutes: 120,
    creditModel: contract.creditModel,
    creditAmount: 500,
    currencyCode: contract.currencyCode,
    status,
    computationVersion: 1,
    computedAt: createdAt,
    createdAt,
    updatedAt: createdAt,
  };
}

/** Unlike InMemoryEventBus, it lets a test wait until an event is handled. */
class RecordingEventBus {
  private readonly handlers = new Map<string, (event: IntegrationEvent) => Promise<void>>();
  readonly publish = vi.fn().mockResolvedValue(undefined);

  subscribe(eventType: string, handler: (event: IntegrationEvent) => Promise<void>) {
    this.handlers.set(eventType, handler);
  }

  hasHandlerFor(eventType: string) {
    return this.handlers.has(eventType);
  }

  async deliverSlaBreach(tenantId: string, payload: JsonObject) {
    const handler = this.handlers.get(StandardEventType.SlaBreached);
    if (!handler) throw new Error('Nothing is subscribed to SlaBreached');
    await handler({
      id: 'event-1',
      correlationId: 'correlation-1',
      tenantId,
      eventType: StandardEventType.SlaBreached,
      sourceSystem: 'test',
      payload,
      status: IntegrationStatus.Pending,
      createdAt: new Date('2026-12-29T00:00:00Z'),
    });
  }
}

/** Finds a record by tenant and id, as the repositories do. */
function findIn(records: { id: string; tenantId: string }[]) {
  return async (tenantId: string, id: string) =>
    records.find((record) => record.tenantId === tenantId && record.id === id) ?? null;
}

describe('ContractCreditService', () => {
  let app: INestApplicationContext;
  let eventBus: RecordingEventBus;
  let createCredit: ReturnType<typeof vi.fn>;
  let updateCredit: ReturnType<typeof vi.fn>;
  let updateEarnedCredit: ReturnType<typeof vi.fn>;
  let updateStatus: ReturnType<typeof vi.fn>;
  let storedCredit: ContractCreditEvent | null;

  beforeEach(async () => {
    eventBus = new RecordingEventBus();
    createCredit = vi.fn(async (credit: CreateContractCreditEventInput) => ({ id: 'credit-1', ...credit }));
    storedCredit = null;
    const applyPatch = async (_tenantId: string, _credit: unknown, patch: Partial<ContractCreditEvent>) => ({
      ...storedCredit,
      ...patch,
    });
    updateCredit = vi.fn(applyPatch);
    updateEarnedCredit = vi.fn(applyPatch);
    updateStatus = vi.fn(applyPatch);
    const creditRepository = {
      findById: async () => storedCredit,
      findOpenForWorkOrder: async () => storedCredit,
      updateForRecompute: updateCredit,
      updateEarnedForRecompute: updateEarnedCredit,
      updateStatus,
      sumEarnedInWindow: async () => 0,
      create: createCredit,
    };

    @Module({
      providers: [
        ContractCreditService,
        { provide: EVENT_BUS, useValue: eventBus },
        { provide: CONTRACT_CREDIT_EVENT_REPOSITORY, useValue: creditRepository },
        { provide: PROCUREMENT_REPOSITORY, useValue: { findContractById: findIn([contract, contractOfTenantB]) } },
        { provide: ASSET_REPOSITORY, useValue: { findById: findIn([leasedAsset]) } },
        // The same scope as in AppModule: whatever injects it is created only when a request arrives.
        {
          provide: TenantContext,
          scope: Scope.REQUEST,
          useFactory: (request: { tenantContext: TenantContext }) => request.tenantContext,
          inject: [REQUEST],
        },
      ],
    })
    class ContractCreditModule {}

    app = await NestFactory.createApplicationContext(ContractCreditModule, { logger: false });
  });

  afterEach(async () => {
    await app.close();
  });

  it('#389 TC1 the credit service is subscribed as soon as the app starts', () => {
    expect(eventBus.hasHandlerFor(StandardEventType.SlaBreached)).toBe(true);
  });

  // Vitest drops the parameter types that Nest reads, so the app above would not notice a parameter
  // that has only a type, such as `tenantContext: TenantContext`. With a token it would.
  it('#389 TC1 every constructor parameter has an injection token', () => {
    const injectedParameters = Reflect.getMetadata('self:paramtypes', ContractCreditService);

    expect(injectedParameters).toHaveLength(ContractCreditService.length);
  });

  it('#389 TC2 a breach on a covered asset earns one credit', async () => {
    await eventBus.deliverSlaBreach(TENANT_A, {
      assetId: leasedAsset.id,
      workOrderId: WORK_ORDER_ID,
      breachMinutes: 120,
    });

    expect(createCredit).toHaveBeenCalledOnce();
    expect(createCredit).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT_A,
        contractId: contract.id,
        assetId: leasedAsset.id,
        workOrderId: WORK_ORDER_ID,
        breachMinutes: 120,
        creditAmount: 500,
        status: ContractCreditStatus.Earned,
      }),
    );
    expect(eventBus.publish).toHaveBeenCalledOnce();
    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT_A, eventType: StandardEventType.ContractCreditEarned }),
    );
  });

  it("#389 TC3 a breach never credits another tenant's asset", async () => {
    await eventBus.deliverSlaBreach(TENANT_B, { assetId: leasedAsset.id, breachMinutes: 120 });

    expect(createCredit).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it.each([
    ['an asset', { breachMinutes: 120 }],
    ['minutes', { assetId: leasedAsset.id, breachMinutes: 0 }],
  ])('#389 TC4 a breach without %s earns nothing', async (_missing, payload) => {
    await eventBus.deliverSlaBreach(TENANT_A, payload);

    expect(createCredit).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it.each([
    ContractCreditStatus.Claimed,
    ContractCreditStatus.AppliedToInvoice,
    ContractCreditStatus.Disputed,
    ContractCreditStatus.Void,
  ])('#390 TC1 a settled credit keeps its amount when the breach arrives again: %s', async (status) => {
    const warn = vi.spyOn(Logger.prototype, 'warn');
    storedCredit = creditWithStatus(status);

    const credit = await app.get(ContractCreditService).processBreachCredit(longerBreach);

    expect(credit).toEqual(creditWithStatus(status));
    expect(updateCredit).not.toHaveBeenCalled();
    expect(updateEarnedCredit).not.toHaveBeenCalled();
    expect(createCredit).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`credit-1 (tenant ${TENANT_A}) is ${status}`));
    warn.mockRestore();
  });

  it('#390 TC2 an earned credit follows a longer breach', async () => {
    storedCredit = creditWithStatus(ContractCreditStatus.Earned);

    await eventBus.deliverSlaBreach(TENANT_A, {
      assetId: leasedAsset.id,
      workOrderId: WORK_ORDER_ID,
      breachMinutes: MINUTES_IN_TWO_DAYS,
    });

    expect(updateEarnedCredit).toHaveBeenCalledOnce();
    expect(updateEarnedCredit).toHaveBeenCalledWith(
      TENANT_A,
      'credit-1',
      expect.objectContaining({ breachMinutes: MINUTES_IN_TWO_DAYS, creditAmount: 1000 }),
    );
    expect(createCredit).not.toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalledOnce();
    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: StandardEventType.ContractCreditRecomputed }),
    );
  });

  it('#390 TC3 a manual recalculation still changes a claimed credit', async () => {
    storedCredit = creditWithStatus(ContractCreditStatus.Claimed);

    const credit = await app
      .get(ContractCreditService)
      .manualRecompute(TENANT_A, 'credit-1', { breachMinutes: MINUTES_IN_TWO_DAYS });

    expect(credit).toMatchObject({ breachMinutes: MINUTES_IN_TWO_DAYS, creditAmount: 1000 });
  });

  it('#421 TC2 a credit claimed meanwhile is left alone', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn');
    storedCredit = creditWithStatus(ContractCreditStatus.Earned);
    updateEarnedCredit.mockImplementation(async () => {
      storedCredit = creditWithStatus(ContractCreditStatus.Claimed);
      return null;
    });

    const credit = await app.get(ContractCreditService).processBreachCredit(longerBreach);

    expect(updateEarnedCredit).toHaveBeenCalledOnce();
    expect(credit).toEqual(creditWithStatus(ContractCreditStatus.Claimed));
    expect(updateCredit).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`credit-1 (tenant ${TENANT_A}) is claimed`));
    warn.mockRestore();
  });

  it('#421 a credit deleted meanwhile is not returned', async () => {
    storedCredit = creditWithStatus(ContractCreditStatus.Earned);
    updateEarnedCredit.mockImplementation(async () => {
      storedCredit = null;
      return null;
    });

    const credit = await app.get(ContractCreditService).processBreachCredit(longerBreach);

    expect(credit).toBeNull();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it.each([ContractCreditStatus.Earned, ContractCreditStatus.Claimed])(
    '#421 TC3 a manual recalculation still changes a credit: %s',
    async (status) => {
      storedCredit = creditWithStatus(status);

      const credit = await app
        .get(ContractCreditService)
        .manualRecompute(TENANT_A, 'credit-1', { breachMinutes: MINUTES_IN_TWO_DAYS });

      expect(credit).toMatchObject({ status, breachMinutes: MINUTES_IN_TWO_DAYS, creditAmount: 1000 });
      expect(updateCredit).toHaveBeenCalledOnce();
      expect(updateEarnedCredit).not.toHaveBeenCalled();
      expect(eventBus.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: StandardEventType.ContractCreditRecomputed,
          payload: { creditEventId: 'credit-1', contractId: contract.id, previousAmount: 500, newAmount: 1000 },
        }),
      );
    },
  );

  it('#421 TC3 an earned credit still changes and reports its new amount', async () => {
    storedCredit = creditWithStatus(ContractCreditStatus.Earned);

    const credit = await app.get(ContractCreditService).processBreachCredit(longerBreach);

    expect(credit).toMatchObject({ breachMinutes: MINUTES_IN_TWO_DAYS, creditAmount: 1000 });
    expect(updateCredit).not.toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: StandardEventType.ContractCreditRecomputed,
        payload: { creditEventId: 'credit-1', contractId: contract.id, previousAmount: 500, newAmount: 1000 },
      }),
    );
  });

  const claim = () => app.get(ContractCreditService).claim(TENANT_A, 'credit-1', 'user-1');
  const dispute = () => app.get(ContractCreditService).dispute(TENANT_A, 'credit-1', 'Wrong amount');
  const voidCredit = () => app.get(ContractCreditService).voidCredit(TENANT_A, 'credit-1');

  const statusChanges = [
    {
      action: 'claim',
      change: claim,
      status: ContractCreditStatus.Claimed,
      eventType: StandardEventType.ContractCreditClaimed,
    },
    {
      action: 'dispute',
      change: dispute,
      status: ContractCreditStatus.Disputed,
      eventType: StandardEventType.ContractCreditDisputed,
    },
    {
      action: 'void',
      change: voidCredit,
      status: ContractCreditStatus.Void,
      eventType: StandardEventType.ContractCreditVoid,
    },
  ];

  it.each(statusChanges)(
    '#478 TC3 a change of status is stored and publishes one event: $action',
    async ({ change, status, eventType }) => {
      storedCredit = creditWithStatus(ContractCreditStatus.Earned);

      expect(await change()).toMatchObject({ id: 'credit-1', status });

      expect(updateStatus).toHaveBeenCalledOnce();
      expect(updateStatus).toHaveBeenCalledWith(
        TENANT_A,
        { id: 'credit-1', expectedStatus: ContractCreditStatus.Earned },
        expect.objectContaining({ status }),
      );
      expect(eventBus.publish).toHaveBeenCalledOnce();
      expect(eventBus.publish).toHaveBeenCalledWith(expect.objectContaining({ tenantId: TENANT_A, eventType }));
    },
  );

  it.each(statusChanges)(
    '#478 TC3 a change that came second is refused and publishes nothing: $action',
    async ({ action, change }) => {
      storedCredit = creditWithStatus(ContractCreditStatus.Earned);
      updateStatus.mockImplementation(async () => {
        storedCredit = creditWithStatus(ContractCreditStatus.AppliedToInvoice);
        return null;
      });

      await expect(change()).rejects.toMatchObject({
        name: 'InvalidStatusError',
        message: `Cannot ${action} ContractCreditEvent in status: applied_to_invoice`,
      });

      expect(eventBus.publish).not.toHaveBeenCalled();
    },
  );

  it('#478 TC3 a credit deleted meanwhile is reported as not found', async () => {
    storedCredit = creditWithStatus(ContractCreditStatus.Earned);
    updateStatus.mockImplementation(async () => {
      storedCredit = null;
      return null;
    });

    await expect(claim()).rejects.toMatchObject({ name: 'EntityNotFoundError' });

    expect(eventBus.publish).not.toHaveBeenCalled();
  });

  it.each([
    { action: 'claim', change: claim, status: ContractCreditStatus.Claimed },
    { action: 'claim', change: claim, status: ContractCreditStatus.AppliedToInvoice },
    { action: 'claim', change: claim, status: ContractCreditStatus.Disputed },
    { action: 'claim', change: claim, status: ContractCreditStatus.Void },
    { action: 'void', change: voidCredit, status: ContractCreditStatus.Void },
  ])('#478 TC4 a credit in status $status cannot be changed: $action', async ({ action, change, status }) => {
    storedCredit = creditWithStatus(status);

    await expect(change()).rejects.toMatchObject({
      name: 'InvalidStatusError',
      message: `Cannot ${action} ContractCreditEvent in status: ${status}`,
    });

    expect(updateStatus).not.toHaveBeenCalled();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });
});
