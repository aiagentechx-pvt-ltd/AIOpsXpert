import 'reflect-metadata';
import {
  ContractCoverageType,
  ContractCreditModel,
  EntityNotFoundError,
  ServiceContractType,
  TenantContext,
  ValidationError,
  type ProcurementRepository,
  type ServiceContract,
} from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { InMemoryProcurementRepository, TENANT_A, VENDOR_A, VENDOR_OF_TENANT_B } from './in-memory-procurement.test';
import { ProcurementService } from './procurement.service';

const CONTRACT = {
  contractNumber: 'AMC-7',
  contractType: ServiceContractType.Amc,
  vendorId: VENDOR_A.id,
  coverageType: ContractCoverageType.Full,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  creditModel: ContractCreditModel.PercentOfMonthly,
  creditUnitAmount: 5,
};

function setUp() {
  const repo = new InMemoryProcurementRepository();
  const service = new ProcurementService(
    repo as Partial<ProcurementRepository> as ProcurementRepository,
    new TenantContext(TENANT_A),
  );
  return { repo, service };
}

describe('ProcurementService: service contracts', () => {
  it.each([
    { problem: 'an end before its start', change: { endDate: '2025-12-31' } },
    { problem: 'a start after its end', change: { startDate: '2027-01-01' } },
    { problem: 'a credit of 101 percent', change: { creditUnitAmount: 101 } },
    { problem: 'a credit of 0 percent', change: { creditUnitAmount: 0 } },
    { problem: 'a percentage that was cleared', change: { creditUnitAmount: null } },
  ])('#543 TC2 a contract that would have $problem is not saved', async ({ change }) => {
    const { repo, service } = setUp();
    await expect(service.createContract({ ...CONTRACT, ...change })).rejects.toThrow(ValidationError);
    expect(repo.contracts).toEqual([]);

    const saved = await service.createContract(CONTRACT);
    await expect(service.updateContract(saved.id, change)).rejects.toThrow(ValidationError);
    expect(repo.contracts).toEqual([saved]);
  });

  it('#543 TC2 an amount above 100 becomes wrong when only the model changes to a percentage', async () => {
    const { repo, service } = setUp();
    const daily = { ...CONTRACT, creditModel: ContractCreditModel.DailyCreditAmount, creditUnitAmount: 500 };
    const saved = await service.createContract(daily);

    const change = { creditModel: ContractCreditModel.PercentOfMonthly };

    await expect(service.updateContract(saved.id, change)).rejects.toThrow(ValidationError);
    expect(repo.contracts).toEqual([saved]);
  });

  it('#543 a contract of one day and a credit of 100 percent are saved', async () => {
    const { repo, service } = setUp();

    await service.createContract({ ...CONTRACT, endDate: CONTRACT.startDate, creditUnitAmount: 100 });

    expect(repo.contracts).toHaveLength(1);
  });

  it('#543 TC3 a vendor of another tenant is not found', async () => {
    const { repo, service } = setUp();
    const saved = await service.createContract(CONTRACT);
    const change = { vendorId: VENDOR_OF_TENANT_B.id };

    await expect(service.createContract({ ...CONTRACT, ...change })).rejects.toThrow(EntityNotFoundError);
    await expect(service.updateContract(saved.id, change)).rejects.toThrow(EntityNotFoundError);
    expect(repo.contracts).toEqual([saved]);
  });

  it('#543 an older contract whose vendor is no id needs a vendor before it can change', async () => {
    const { repo, service } = setUp();
    const saved = await service.createContract(CONTRACT);
    const older: ServiceContract = { ...saved, vendorId: 'Cooling Ltd' };
    repo.contracts = [older];

    await expect(service.updateContract(saved.id, { isActive: false })).rejects.toThrow(EntityNotFoundError);
    await service.updateContract(saved.id, { isActive: false, vendorId: VENDOR_A.id.toUpperCase() });

    expect(repo.contracts).toEqual([{ ...saved, isActive: false }]);
  });
});
