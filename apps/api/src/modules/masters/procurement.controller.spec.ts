import 'reflect-metadata';
import { INestApplication, Inject, Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CreateServiceContractRequest, UpdateServiceContractRequest } from '@aiopsxpert/api-contracts';
import { TenantContext, type ProcurementRepository } from '@aiopsxpert/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GlobalExceptionFilter } from '../../filters/global-exception.filter';
import { TransformInterceptor } from '../../interceptors/transform.interceptor';
import { InMemoryProcurementRepository, TENANT_A, VENDOR_A } from './in-memory-procurement.test';
import { ProcurementController } from './procurement.controller';
import { ProcurementService } from './procurement.service';
import { VendorIntelligenceService } from './vendor-intelligence.service';

/** What the contract form sends for a contract without a credit. The four credit fields come with #396. */
const FORM_CONTRACT = {
  contractNumber: 'AMC-7',
  contractType: 'amc',
  vendorId: VENDOR_A.id,
  coverageType: 'full',
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  costPerPeriod: 0,
  costPeriod: 'annually',
  currencyCode: 'USD',
  responseSlaMinutes: 240,
  resolutionSlaMinutes: 1440,
  autoRenew: false,
  renewalReminderDays: 30,
  termsDocumentUrl: '',
  isActive: true,
  creditModel: 'none',
  creditUnitAmount: null,
  creditCapPerMonth: null,
  gracePeriodMinutes: null,
};
const DAILY_CREDIT = {
  creditModel: 'daily_credit_amount',
  creditUnitAmount: 500,
  creditCapPerMonth: 5000,
  gracePeriodMinutes: 30,
};

const repo = new InMemoryProcurementRepository();

// The test compiler leaves out the types Nest needs, to inject the services and to check the request bodies.
Inject(ProcurementService)(ProcurementController, undefined, 0);
Inject(VendorIntelligenceService)(ProcurementController, undefined, 1);
Reflect.defineMetadata('design:paramtypes', [CreateServiceContractRequest], ProcurementController.prototype, 'createContract');
Reflect.defineMetadata(
  'design:paramtypes',
  [String, UpdateServiceContractRequest],
  ProcurementController.prototype,
  'updateContract',
);

@Module({
  controllers: [ProcurementController],
  providers: [
    {
      provide: ProcurementService,
      useValue: new ProcurementService(
        repo as Partial<ProcurementRepository> as ProcurementRepository,
        new TenantContext(TENANT_A),
      ),
    },
    { provide: VendorIntelligenceService, useValue: {} },
  ],
})
class ProcurementApiModule {}

describe('Service contract routes', () => {
  let app: INestApplication;
  let contractsUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(ProcurementApiModule, { logger: false });
    // The same as in main.ts.
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.listen(0, '127.0.0.1');
    contractsUrl = `${await app.getUrl()}/masters/procurement/contracts`;
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    repo.contracts = [];
  });

  async function send(method: 'POST' | 'PUT', body: object, id = '') {
    const response = await fetch(`${contractsUrl}/${id}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, answer: await response.json() };
  }

  it.each([
    { problem: 'no vendor', change: { vendorId: undefined }, field: 'vendorId' },
    { problem: 'an unknown type', change: { contractType: 'lease' }, field: 'contractType' },
    { problem: 'a negative cost', change: { costPerPeriod: -1 }, field: 'costPerPeriod' },
    { problem: 'an end before the start', change: { endDate: '2025-12-31' }, field: 'endDate' },
  ])('#543 TC1 a contract with $problem is refused', async ({ change, field }) => {
    const { status, answer } = await send('POST', { ...FORM_CONTRACT, ...change });

    expect(status).toBe(400);
    expect(JSON.stringify(answer.error)).toContain(field);
    expect(repo.contracts).toEqual([]);
  });

  it('#543 TC4 what the form sends is saved', async () => {
    const created = await send('POST', { ...FORM_CONTRACT, ...DAILY_CREDIT });

    expect(created.status).toBe(201);
    const { id } = created.answer.data;
    expect(repo.contracts).toEqual([{ ...FORM_CONTRACT, ...DAILY_CREDIT, id, tenantId: TENANT_A }]);

    // The form sends null for each credit field that was emptied.
    const changed = await send('PUT', FORM_CONTRACT, id);

    expect(changed.status).toBe(200);
    expect(repo.contracts).toEqual([{ ...FORM_CONTRACT, id, tenantId: TENANT_A }]);
  });

  it('#543 a change keeps what it leaves out, and drops what the request does not name', async () => {
    const { answer } = await send('POST', FORM_CONTRACT);
    const { id } = answer.data;

    const { status } = await send('PUT', { isActive: false, id: 'other', tenantId: 'tenant-b', note: 'x' }, id);

    expect(status).toBe(200);
    expect(repo.contracts).toEqual([{ ...FORM_CONTRACT, isActive: false, id, tenantId: TENANT_A }]);
  });
});
