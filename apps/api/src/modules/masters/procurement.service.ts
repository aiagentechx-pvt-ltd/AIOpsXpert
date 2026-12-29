import { Injectable, Inject } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { CreateServiceContractRequest, UpdateServiceContractRequest } from '@aiopsxpert/api-contracts';
import {
  ContractCreditModel,
  PROCUREMENT_REPOSITORY,
  ProcurementRepository,
  Vendor,
  ServiceContract,
  TenantContext,
  EntityNotFoundError,
  ValidationError,
} from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

const MAX_PERCENTAGE = 100;

type ContractFields = Omit<ServiceContract, 'id' | 'tenantId'>;

@Injectable()
export class ProcurementService {
  constructor(
    @Inject(PROCUREMENT_REPOSITORY)
    private readonly procurementRepository: ProcurementRepository,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listVendors(): Promise<Vendor[]> {
    return this.procurementRepository.findAllVendors(this.tenantId);
  }

  async getVendor(id: string): Promise<Vendor> {
    const vendor = await this.procurementRepository.findVendorById(this.tenantId, id);
    if (!vendor) throw new EntityNotFoundError('Vendor', id);
    return vendor;
  }

  async createVendor(data: any): Promise<Vendor> {
    return this.procurementRepository.saveVendor({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId,
    });
  }

  async listAllContracts(): Promise<ServiceContract[]> {
    return this.procurementRepository.findAllContracts(this.tenantId);
  }

  async getContract(id: string): Promise<ServiceContract> {
    const contract = await this.procurementRepository.findContractById(this.tenantId, id);
    if (!contract) throw new EntityNotFoundError('ServiceContract', id);
    return contract;
  }

  async listContractsByVendor(vendorId: string): Promise<ServiceContract[]> {
    return this.procurementRepository.findContractsByVendor(this.tenantId, vendorId);
  }

  async listContractsByAsset(assetId: string): Promise<ServiceContract[]> {
    return this.procurementRepository.findContractsByAsset(this.tenantId, assetId);
  }

  async createContract(request: CreateServiceContractRequest): Promise<ServiceContract> {
    return this.saveValidContract({ ...toSentFields(request), id: uuidv4(), tenantId: this.tenantId });
  }

  async updateContract(id: string, request: UpdateServiceContractRequest): Promise<ServiceContract> {
    const contract = await this.getContract(id);
    return this.saveValidContract({ ...contract, ...toSentFields(request) });
  }

  /** Checks the contract as it would be saved, because a change can send only one of two values that belong together. */
  private async saveValidContract(contract: ServiceContract): Promise<ServiceContract> {
    assertContractIsValid(contract);
    const vendor = await this.findContractVendor(contract.vendorId);
    // The vendor's id as it is stored, because contracts are found by it as text and a request may write it in capitals.
    return this.procurementRepository.saveContract({ ...contract, vendorId: vendor.id });
  }

  private async findContractVendor(vendorId: string): Promise<Vendor> {
    // An older contract can hold any text here, and the database fails when it looks for one that is no id.
    if (!isUUID(vendorId, 'loose')) throw new EntityNotFoundError('Vendor', vendorId);
    return this.getVendor(vendorId);
  }

  async getVendorPerformance(vendorId: string): Promise<any> {
    const vendor = await this.getVendor(vendorId);
    const contracts = await this.procurementRepository.findContractsByVendor(this.tenantId, vendorId);

    const now = new Date();
    const in30Days = new Date();
    in30Days.setDate(now.getDate() + 30);

    const active = contracts.filter((c) => c.isActive && new Date(c.endDate) > now);
    const expiringSoon = contracts.filter((c) => {
      const end = new Date(c.endDate);
      return end > now && end <= in30Days;
    });

    const toMonthly = (c: ServiceContract): number => {
      if (!c.costPerPeriod) return 0;
      if (c.costPeriod === 'monthly') return c.costPerPeriod;
      if (c.costPeriod === 'quarterly') return c.costPerPeriod / 3;
      if (c.costPeriod === 'annually') return c.costPerPeriod / 12;
      return c.costPerPeriod;
    };

    const totalMonthlyValue = active.reduce((sum, c) => sum + toMonthly(c), 0);

    const slasWithResponse = active.filter((c) => c.responseSlaMinutes);
    const avgResponseSla = slasWithResponse.length
      ? slasWithResponse.reduce((sum, c) => sum + (c.responseSlaMinutes ?? 0), 0) / slasWithResponse.length
      : null;

    const slasWithResolution = active.filter((c) => c.resolutionSlaMinutes);
    const avgResolutionSla = slasWithResolution.length
      ? slasWithResolution.reduce((sum, c) => sum + (c.resolutionSlaMinutes ?? 0), 0) / slasWithResolution.length
      : null;

    const coverageTypes = [...new Set(active.map((c) => c.coverageType))];

    return {
      vendorId: vendor.id,
      vendorName: vendor.name,
      vendorCode: vendor.vendorCode,
      rating: vendor.rating ?? null,
      specializations: vendor.specializations ?? [],
      totalContracts: contracts.length,
      activeContracts: active.length,
      expiringSoonContracts: expiringSoon.length,
      totalMonthlyValue: Number(totalMonthlyValue.toFixed(2)),
      currencyCode: active[0]?.currencyCode ?? 'INR',
      avgResponseSlaMinutes: avgResponseSla !== null ? Math.round(avgResponseSla) : null,
      avgResolutionSlaMinutes: avgResolutionSla !== null ? Math.round(avgResolutionSla) : null,
      coverageTypes,
      expiringContracts: expiringSoon.map((c) => ({
        contractId: c.id,
        contractNumber: c.contractNumber,
        endDate: c.endDate,
        contractType: c.contractType,
      })),
    };
  }
}

/**
 * The fields that were sent. The request object holds a field that was left out as `undefined`, and it must not replace
 * a stored value.
 */
function toSentFields(request: CreateServiceContractRequest | UpdateServiceContractRequest): ContractFields {
  const sentFields = Object.fromEntries(Object.entries(request).filter(([, value]) => value !== undefined));
  // The repository takes and gives dates as YYYY-MM-DD and an empty field as null, which its type does not say.
  return sentFields as unknown as ContractFields;
}

function assertContractIsValid({ startDate, endDate, creditModel, creditUnitAmount }: ServiceContract): void {
  if (endDate < startDate) throw new ValidationError('endDate must not be before startDate');
  const percentage = creditUnitAmount ?? 0;
  if (creditModel === ContractCreditModel.PercentOfMonthly && (percentage <= 0 || percentage > MAX_PERCENTAGE)) {
    throw new ValidationError('creditUnitAmount must be above 0 and at most 100 when creditModel is percent_of_monthly');
  }
}
