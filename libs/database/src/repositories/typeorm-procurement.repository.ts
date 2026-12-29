import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProcurementRepository, Vendor, ServiceContract } from '@aiopsxpert/domain';
import { VendorEntity, ServiceContractEntity } from '../entities/contract.entity';

@Injectable()
export class TypeOrmProcurementRepository implements ProcurementRepository {
  constructor(
    @InjectRepository(VendorEntity)
    private readonly vendorRepo: Repository<VendorEntity>,
    @InjectRepository(ServiceContractEntity)
    private readonly contractRepo: Repository<ServiceContractEntity>,
  ) {}

  async findAllVendors(tenantId: string): Promise<Vendor[]> {
    const entities = await this.vendorRepo.find({ where: { tenantId, isDeleted: false } });
    return entities.map((e) => this.mapToVendorDomain(e));
  }

  async findVendorById(tenantId: string, id: string): Promise<Vendor | null> {
    const entity = await this.vendorRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.mapToVendorDomain(entity) : null;
  }

  async saveVendor(vendor: Vendor): Promise<Vendor> {
    const entity = this.mapToVendorEntity(vendor);
    const saved = await this.vendorRepo.save(entity);
    return this.mapToVendorDomain(saved);
  }

  async findAllContracts(tenantId: string): Promise<ServiceContract[]> {
    const entities = await this.contractRepo.find({
      where: { tenantId, isDeleted: false },
      order: { endDate: 'ASC' },
    });
    return entities.map((e) => this.mapToContractDomain(e));
  }

  async findContractById(tenantId: string, id: string): Promise<ServiceContract | null> {
    const entity = await this.contractRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.mapToContractDomain(entity) : null;
  }

  async findContractsByIds(tenantId: string, ids: string[]): Promise<ServiceContract[]> {
    if (ids.length === 0) return [];
    const entities = await this.contractRepo.find({ where: { tenantId, id: In(ids), isDeleted: false } });
    return entities.map((e) => this.mapToContractDomain(e));
  }

  async findContractsByVendor(tenantId: string, vendorId: string): Promise<ServiceContract[]> {
    const entities = await this.contractRepo.find({ where: { tenantId, vendorId, isDeleted: false } });
    return entities.map((e) => this.mapToContractDomain(e));
  }

  async findContractsByAsset(tenantId: string, assetId: string): Promise<ServiceContract[]> {
    const entities = await this.contractRepo.find({ where: { tenantId, assetId, isDeleted: false } });
    return entities.map((e) => this.mapToContractDomain(e));
  }

  async saveContract(contract: ServiceContract): Promise<ServiceContract> {
    const entity = this.mapToContractEntity(contract);
    const saved = await this.contractRepo.save(entity);
    return this.mapToContractDomain(saved);
  }

  private mapToVendorDomain(entity: VendorEntity): Vendor {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      vendorCode: entity.vendorCode,
      contactName: entity.contactName,
      contactPhone: entity.contactPhone,
      contactEmail: entity.contactEmail,
      address: entity.address,
      specializations: entity.specializations,
      isInternal: entity.isInternal,
      rating: entity.rating,
      isActive: entity.isActive,
      gstNumber: entity.gstNumber,
    };
  }

  private mapToVendorEntity(domain: Vendor): VendorEntity {
    const entity = new VendorEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.vendorCode = domain.vendorCode;
    entity.contactName = domain.contactName;
    entity.contactPhone = domain.contactPhone;
    entity.contactEmail = domain.contactEmail;
    entity.address = domain.address;
    entity.specializations = domain.specializations;
    entity.isInternal = domain.isInternal;
    entity.rating = domain.rating;
    entity.isActive = domain.isActive;
    entity.gstNumber = domain.gstNumber;
    return entity;
  }

  private mapToContractDomain(entity: ServiceContractEntity): ServiceContract {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      assetCategoryId: entity.assetCategoryId,
      contractType: entity.contractType,
      vendorId: entity.vendorId,
      contractNumber: entity.contractNumber,
      startDate: entity.startDate,
      endDate: entity.endDate,
      coverageType: entity.coverageType,
      responseSlaMinutes: entity.responseSlaMinutes,
      resolutionSlaMinutes: entity.resolutionSlaMinutes,
      currencyCode: entity.currencyCode,
      costPerPeriod: storedAmount(entity.costPerPeriod),
      costPeriod: entity.costPeriod as any,
      autoRenew: entity.autoRenew,
      renewalReminderDays: entity.renewalReminderDays,
      termsDocumentUrl: entity.termsDocumentUrl,
      isActive: entity.isActive,
      creditModel: entity.creditModel,
      creditUnitAmount: storedAmount(entity.creditUnitAmount),
      creditCapPerMonth: storedAmount(entity.creditCapPerMonth),
      gracePeriodMinutes: entity.gracePeriodMinutes,
    };
  }

  private mapToContractEntity(domain: ServiceContract): ServiceContractEntity {
    const entity = new ServiceContractEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.assetCategoryId = domain.assetCategoryId;
    entity.contractType = domain.contractType;
    entity.vendorId = domain.vendorId;
    entity.contractNumber = domain.contractNumber;
    entity.startDate = domain.startDate;
    entity.endDate = domain.endDate;
    entity.coverageType = domain.coverageType;
    entity.responseSlaMinutes = domain.responseSlaMinutes;
    entity.resolutionSlaMinutes = domain.resolutionSlaMinutes;
    entity.currencyCode = domain.currencyCode;
    entity.costPerPeriod = domain.costPerPeriod;
    entity.costPeriod = domain.costPeriod;
    entity.autoRenew = domain.autoRenew;
    entity.renewalReminderDays = domain.renewalReminderDays;
    entity.termsDocumentUrl = domain.termsDocumentUrl;
    entity.isActive = domain.isActive;
    entity.creditModel = domain.creditModel;
    entity.creditUnitAmount = domain.creditUnitAmount;
    entity.creditCapPerMonth = domain.creditCapPerMonth;
    entity.gracePeriodMinutes = domain.gracePeriodMinutes;
    return entity;
  }
}

/** The database gives a numeric column as text, and `null` when it is not set, whatever the entity's type says. */
function storedAmount(value: number | string | null | undefined): number | undefined {
  return value === null || value === undefined ? undefined : Number(value);
}
