import {
  ASSET_REPOSITORY,
  AssetOwnership,
  CONTRACT_CREDIT_EVENT_REPOSITORY,
  ContractCreditModel,
  ContractCreditStatus,
  CreateContractCreditEventInput,
  EVENT_BUS,
  IntegrationEvent,
  IntegrationStatus,
  JsonObject,
  PROCUREMENT_REPOSITORY,
  StandardEventType,
  TenantContext,
} from '@aiopsxpert/domain';
import { INestApplicationContext, Module, Scope } from '@nestjs/common';
import { NestFactory, REQUEST } from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractCreditService } from './contract-credit.service';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';

const contract = {
  id: 'contract-1',
  tenantId: TENANT_A,
  isActive: true,
  creditModel: ContractCreditModel.FixedPerBreach,
  creditUnitAmount: 500,
  currencyCode: 'INR',
};
// Tenant B has a contract with the same id, so only the asset can stop a credit for tenant B.
const contractOfTenantB = { ...contract, tenantId: TENANT_B };
const leasedAsset = {
  id: 'asset-1',
  tenantId: TENANT_A,
  ownership: AssetOwnership.Leased,
  ownershipContractRef: contract.id,
};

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

  beforeEach(async () => {
    eventBus = new RecordingEventBus();
    createCredit = vi.fn(async (credit: CreateContractCreditEventInput) => ({ id: 'credit-1', ...credit }));
    const creditRepository = {
      findOpenForWorkOrder: async () => null,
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
      workOrderId: 'work-order-1',
      breachMinutes: 120,
    });

    expect(createCredit).toHaveBeenCalledOnce();
    expect(createCredit).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT_A,
        contractId: contract.id,
        assetId: leasedAsset.id,
        workOrderId: 'work-order-1',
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
});
