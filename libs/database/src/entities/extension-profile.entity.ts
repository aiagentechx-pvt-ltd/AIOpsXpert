import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity, BaseTenantTimestamptzEntity } from './base.entity';
// MedicalDeviceRiskClass is a string union — no import needed

@Entity({ name: 'vehicle_profile' })
@Index(['tenantId', 'assetId'])
export class VehicleProfileEntity extends BaseTenantEntity {

  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column({ name: 'vehicle_type' })
  vehicleType!: string;

  @Column({ name: 'engine_type' })
  engineType!: string;

  @Column({ name: 'engine_capacity', type: 'int', nullable: true })
  engineCapacity?: number;

  @Column()
  transmission!: string;

  @Column({ name: 'seating_capacity', type: 'int', nullable: true })
  seatingCapacity?: number;

  @Column({ name: 'gross_weight_kg', type: 'int', nullable: true })
  grossWeightKg?: number;

  @Column({ name: 'registration_number' })
  registrationNumber!: string;

  @Column({ name: 'registration_expiry', type: 'date', nullable: true })
  registrationExpiry?: Date;

  @Column({ name: 'insurance_provider', nullable: true })
  insuranceProvider?: string;

  @Column({ name: 'insurance_policy_number', nullable: true })
  insurancePolicyNumber?: string;

  @Column({ name: 'insurance_expiry', type: 'date', nullable: true })
  insuranceExpiry?: Date;

  @Column({ name: 'fitness_certificate_expiry', type: 'date', nullable: true })
  fitnessCertificateExpiry?: Date;

  @Column({ name: 'pollution_certificate_expiry', type: 'date', nullable: true })
  pollutionCertificateExpiry?: Date;

  @Column({ name: 'current_odometer', type: 'numeric', precision: 12, scale: 2, nullable: true })
  currentOdometer?: number;

  @Column({ name: 'odometer_unit' })
  odometerUnit!: string; // 'km' | 'miles'

  @Column({ name: 'last_service_odometer', type: 'numeric', precision: 12, scale: 2, nullable: true })
  lastServiceOdometer?: number;

  @Column({ name: 'next_service_odometer', type: 'numeric', precision: 12, scale: 2, nullable: true })
  nextServiceOdometer?: number;

  @Column({ name: 'assigned_driver_id', nullable: true })
  assignedDriverId?: string;

  @Column({ name: 'home_depot_site_id', nullable: true })
  homeDepotSiteId?: string;
}

@Entity({ name: 'machine_profile' })
@Index(['tenantId', 'assetId'])
export class MachineProfileEntity extends BaseTenantEntity {

  @Column({ name: 'asset_id' })
  assetId!: string;

  @Column({ name: 'machine_type' })
  machineType!: string;

  @Column({ name: 'power_rating_kw', type: 'numeric', precision: 10, scale: 2, nullable: true })
  powerRatingKw?: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true })
  voltage?: number;

  @Column({ name: 'operating_pressure', type: 'numeric', precision: 10, scale: 2, nullable: true })
  operatingPressure?: number;

  @Column({ name: 'max_rpm', type: 'int', nullable: true })
  maxRpm?: number;

  @Column({ name: 'operating_temperature_range', nullable: true })
  operatingTemperatureRange?: string;

  @Column({ name: 'runtime_hours_total', type: 'numeric', precision: 12, scale: 2, nullable: true })
  runtimeHoursTotal?: number;

  @Column({ name: 'last_service_runtime_hours', type: 'numeric', precision: 12, scale: 2, nullable: true })
  lastServiceRuntimeHours?: number;

  @Column({ name: 'next_service_runtime_hours', type: 'numeric', precision: 12, scale: 2, nullable: true })
  nextServiceRuntimeHours?: number;

  @Column({ name: 'safety_class', nullable: true })
  safetyClass?: string;

  @Column({ name: 'requires_lockout_tagout', default: false })
  requiresLockoutTagout!: boolean;
}

@Entity({ name: 'medical_equipment_profile' })
// The database has both: the unique index covers only rows that are not deleted, so the plain one is not a duplicate.
@Index('idx_medical_profile_tenant_asset', ['tenantId', 'assetId'])
@Index('uq_medical_profile_tenant_asset', ['tenantId', 'assetId'], { unique: true, where: '"is_deleted" = false' })
@Index('idx_medical_profile_rfid', ['tenantId', 'rfidTag'], { where: '"rfid_tag" IS NOT NULL AND "is_deleted" = false' })
@Index('idx_medical_profile_nfc', ['tenantId', 'nfcTag'], { where: '"nfc_tag" IS NOT NULL AND "is_deleted" = false' })
export class MedicalEquipmentProfileEntity extends BaseTenantTimestamptzEntity {

  @Column({ name: 'asset_id', type: 'uuid' })
  assetId!: string;

  @Column()
  manufacturer!: string;

  @Column()
  modality!: string;

  @Column({ name: 'risk_class', length: 4 })
  riskClass!: string;

  @Column({ name: 'fda_udi_code', nullable: true })
  fdaUdiCode?: string;

  @Column({ name: 'cdsco_cert_no', nullable: true })
  cdscoCertNo?: string;

  @Column({ name: 'rfid_tag', nullable: true })
  rfidTag?: string;

  @Column({ name: 'nfc_tag', nullable: true })
  nfcTag?: string;

  @Column({ name: 'aem_eligible', default: false })
  aemEligible!: boolean;

  @Column({
    name: 'aem_category',
    nullable: true,
    type: 'varchar',
    length: 20,
  })
  aemCategory?: string;

  @Column({ name: 'is_life_support', default: false })
  isLifeSupport!: boolean;

  @Column({ name: 'hospital_department', nullable: true })
  hospitalDepartment?: string;

  @Column({ name: 'last_calibration_date', type: 'timestamptz', nullable: true })
  lastCalibrationDate?: Date;

  @Column({ name: 'last_pm_date', type: 'timestamptz', nullable: true })
  lastPmDate?: Date;

  @Column({ name: 'warranty_expiry', type: 'timestamptz', nullable: true })
  warrantyExpiry?: Date;

  @Column({ name: 'software_version', nullable: true })
  softwareVersion?: string;
}
