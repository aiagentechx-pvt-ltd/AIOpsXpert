import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExtensionProfileRepository, MachineProfile, MedicalEquipmentProfile, VehicleProfile } from '@aiopsxpert/domain';
import { MachineProfileEntity, MedicalEquipmentProfileEntity, VehicleProfileEntity } from '../entities/extension-profile.entity';

@Injectable()
export class TypeOrmProfileRepository implements ExtensionProfileRepository {
  constructor(
    @InjectRepository(VehicleProfileEntity)
    private readonly vehicleRepo: Repository<VehicleProfileEntity>,
    @InjectRepository(MachineProfileEntity)
    private readonly machineRepo: Repository<MachineProfileEntity>,
    @InjectRepository(MedicalEquipmentProfileEntity)
    private readonly medicalRepo: Repository<MedicalEquipmentProfileEntity>,
  ) {}

  async findVehicleProfileByAssetId(tenantId: string, assetId: string): Promise<VehicleProfile | null> {
    const entity = await this.vehicleRepo.findOne({
      where: { tenantId, assetId }
    });
    return entity ? this.mapVehicleToDomain(entity) : null;
  }

  async findMachineProfileByAssetId(tenantId: string, assetId: string): Promise<MachineProfile | null> {
    const entity = await this.machineRepo.findOne({
      where: { tenantId, assetId }
    });
    return entity ? this.mapMachineToDomain(entity) : null;
  }

  async findVehicleProfilesByTenant(tenantId: string): Promise<VehicleProfile[]> {
    const entities = await this.vehicleRepo.find({ where: { tenantId } });
    return entities.map((entity) => this.mapVehicleToDomain(entity));
  }

  async findMachineProfilesByTenant(tenantId: string): Promise<MachineProfile[]> {
    const entities = await this.machineRepo.find({ where: { tenantId } });
    return entities.map((entity) => this.mapMachineToDomain(entity));
  }

  async saveVehicleProfile(profile: VehicleProfile): Promise<VehicleProfile> {
    const entity = this.mapVehicleToEntity(profile);
    const saved = await this.vehicleRepo.save(entity);
    return this.mapVehicleToDomain(saved);
  }

  async saveMachineProfile(profile: MachineProfile): Promise<MachineProfile> {
    const entity = this.mapMachineToEntity(profile);
    const saved = await this.machineRepo.save(entity);
    return this.mapMachineToDomain(saved);
  }

  async findMedicalEquipmentProfileByAssetId(tenantId: string, assetId: string): Promise<MedicalEquipmentProfile | null> {
    const entity = await this.medicalRepo.findOne({ where: { tenantId, assetId } });
    return entity ? this.mapMedicalToDomain(entity) : null;
  }

  async findMedicalEquipmentProfileByRfid(tenantId: string, rfidTag: string): Promise<MedicalEquipmentProfile | null> {
    const entity = await this.medicalRepo.findOne({ where: { tenantId, rfidTag } });
    return entity ? this.mapMedicalToDomain(entity) : null;
  }

  async findMedicalEquipmentProfileByNfc(tenantId: string, nfcTag: string): Promise<MedicalEquipmentProfile | null> {
    const entity = await this.medicalRepo.findOne({ where: { tenantId, nfcTag } });
    return entity ? this.mapMedicalToDomain(entity) : null;
  }

  async saveMedicalEquipmentProfile(profile: MedicalEquipmentProfile): Promise<MedicalEquipmentProfile> {
    const entity = this.mapMedicalToEntity(profile);
    const saved = await this.medicalRepo.save(entity);
    return this.mapMedicalToDomain(saved);
  }

  async softDeleteProfile(tenantId: string, assetId: string): Promise<void> {
    await this.vehicleRepo.update({ tenantId, assetId }, { isDeleted: true, deletedAt: new Date() });
    await this.machineRepo.update({ tenantId, assetId }, { isDeleted: true, deletedAt: new Date() });
    await this.medicalRepo.update({ tenantId, assetId }, { isDeleted: true, deletedAt: new Date() });
  }

  private mapVehicleToDomain(entity: VehicleProfileEntity): VehicleProfile {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      vehicleType: entity.vehicleType,
      engineType: entity.engineType,
      engineCapacity: entity.engineCapacity,
      transmission: entity.transmission,
      seatingCapacity: entity.seatingCapacity,
      grossWeightKg: entity.grossWeightKg,
      registrationNumber: entity.registrationNumber,
      registrationExpiry: entity.registrationExpiry,
      insuranceProvider: entity.insuranceProvider,
      insurancePolicyNumber: entity.insurancePolicyNumber,
      insuranceExpiry: entity.insuranceExpiry,
      fitnessCertificateExpiry: entity.fitnessCertificateExpiry,
      pollutionCertificateExpiry: entity.pollutionCertificateExpiry,
      currentOdometer: entity.currentOdometer ? Number(entity.currentOdometer) : undefined,
      odometerUnit: entity.odometerUnit as any,
      lastServiceOdometer: entity.lastServiceOdometer ? Number(entity.lastServiceOdometer) : undefined,
      nextServiceOdometer: entity.nextServiceOdometer ? Number(entity.nextServiceOdometer) : undefined,
      assignedDriverId: entity.assignedDriverId,
      homeDepotSiteId: entity.homeDepotSiteId
    };
  }

  private mapVehicleToEntity(domain: VehicleProfile): VehicleProfileEntity {
    const entity = new VehicleProfileEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.vehicleType = domain.vehicleType;
    entity.engineType = domain.engineType;
    entity.engineCapacity = domain.engineCapacity;
    entity.transmission = domain.transmission;
    entity.seatingCapacity = domain.seatingCapacity;
    entity.grossWeightKg = domain.grossWeightKg;
    entity.registrationNumber = domain.registrationNumber;
    entity.registrationExpiry = domain.registrationExpiry;
    entity.insuranceProvider = domain.insuranceProvider;
    entity.insurancePolicyNumber = domain.insurancePolicyNumber;
    entity.insuranceExpiry = domain.insuranceExpiry;
    entity.fitnessCertificateExpiry = domain.fitnessCertificateExpiry;
    entity.pollutionCertificateExpiry = domain.pollutionCertificateExpiry;
    entity.currentOdometer = domain.currentOdometer;
    entity.odometerUnit = domain.odometerUnit;
    entity.lastServiceOdometer = domain.lastServiceOdometer;
    entity.nextServiceOdometer = domain.nextServiceOdometer;
    entity.assignedDriverId = domain.assignedDriverId;
    entity.homeDepotSiteId = domain.homeDepotSiteId;
    return entity;
  }

  private mapMachineToDomain(entity: MachineProfileEntity): MachineProfile {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      machineType: entity.machineType,
      powerRatingKw: entity.powerRatingKw ? Number(entity.powerRatingKw) : undefined,
      voltage: entity.voltage ? Number(entity.voltage) : undefined,
      operatingPressure: entity.operatingPressure ? Number(entity.operatingPressure) : undefined,
      maxRpm: entity.maxRpm,
      operatingTemperatureRange: entity.operatingTemperatureRange,
      runtimeHoursTotal: entity.runtimeHoursTotal ? Number(entity.runtimeHoursTotal) : undefined,
      lastServiceRuntimeHours: entity.lastServiceRuntimeHours ? Number(entity.lastServiceRuntimeHours) : undefined,
      nextServiceRuntimeHours: entity.nextServiceRuntimeHours ? Number(entity.nextServiceRuntimeHours) : undefined,
      safetyClass: entity.safetyClass,
      requiresLockoutTagout: entity.requiresLockoutTagout
    };
  }

  private mapMachineToEntity(domain: MachineProfile): MachineProfileEntity {
    const entity = new MachineProfileEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.machineType = domain.machineType;
    entity.powerRatingKw = domain.powerRatingKw;
    entity.voltage = domain.voltage;
    entity.operatingPressure = domain.operatingPressure;
    entity.maxRpm = domain.maxRpm;
    entity.operatingTemperatureRange = domain.operatingTemperatureRange;
    entity.runtimeHoursTotal = domain.runtimeHoursTotal;
    entity.lastServiceRuntimeHours = domain.lastServiceRuntimeHours;
    entity.nextServiceRuntimeHours = domain.nextServiceRuntimeHours;
    entity.safetyClass = domain.safetyClass;
    entity.requiresLockoutTagout = domain.requiresLockoutTagout;
    return entity;
  }

  private mapMedicalToDomain(entity: MedicalEquipmentProfileEntity): MedicalEquipmentProfile {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      assetId: entity.assetId,
      manufacturer: entity.manufacturer,
      modality: entity.modality,
      riskClass: entity.riskClass as MedicalEquipmentProfile['riskClass'],
      fdaUdiCode: entity.fdaUdiCode,
      cdscoCertNo: entity.cdscoCertNo,
      rfidTag: entity.rfidTag,
      nfcTag: entity.nfcTag,
      aemEligible: entity.aemEligible,
      aemCategory: entity.aemCategory as MedicalEquipmentProfile['aemCategory'],
      isLifeSupport: entity.isLifeSupport,
      hospitalDepartment: entity.hospitalDepartment,
      lastCalibrationDate: entity.lastCalibrationDate,
      lastPmDate: entity.lastPmDate,
      warrantyExpiry: entity.warrantyExpiry,
      softwareVersion: entity.softwareVersion,
    };
  }

  private mapMedicalToEntity(domain: MedicalEquipmentProfile): MedicalEquipmentProfileEntity {
    const entity = new MedicalEquipmentProfileEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.assetId = domain.assetId;
    entity.manufacturer = domain.manufacturer;
    entity.modality = domain.modality;
    entity.riskClass = domain.riskClass;
    entity.fdaUdiCode = domain.fdaUdiCode;
    entity.cdscoCertNo = domain.cdscoCertNo;
    entity.rfidTag = domain.rfidTag;
    entity.nfcTag = domain.nfcTag;
    entity.aemEligible = domain.aemEligible;
    entity.aemCategory = domain.aemCategory;
    entity.isLifeSupport = domain.isLifeSupport;
    entity.hospitalDepartment = domain.hospitalDepartment;
    entity.lastCalibrationDate = domain.lastCalibrationDate;
    entity.lastPmDate = domain.lastPmDate;
    entity.warrantyExpiry = domain.warrantyExpiry;
    entity.softwareVersion = domain.softwareVersion;
    return entity;
  }
}
