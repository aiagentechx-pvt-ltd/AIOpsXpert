import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsNumber,
  IsBoolean,
  IsDateString,
  IsUUID,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BaseRequest, BaseResponse } from '../base';
import { AssetStatus, AssetOwnership, DowntimeCauseCategory } from '@aiopsxpert/domain';

export class CreateVehicleProfileDto {
  @IsString()
  @IsNotEmpty()
  vehicleType!: string;

  @IsString()
  @IsNotEmpty()
  engineType!: string;

  @IsNumber()
  @IsOptional()
  engineCapacity?: number;

  @IsString()
  @IsNotEmpty()
  transmission!: string;

  @IsNumber()
  @IsOptional()
  seatingCapacity?: number;

  @IsNumber()
  @IsOptional()
  grossWeightKg?: number;

  @IsString()
  @IsNotEmpty()
  registrationNumber!: string;

  @IsDateString()
  @IsOptional()
  registrationExpiry?: string;

  @IsString()
  @IsOptional()
  insuranceProvider?: string;

  @IsString()
  @IsOptional()
  insurancePolicyNumber?: string;

  @IsDateString()
  @IsOptional()
  insuranceExpiry?: string;

  @IsNumber()
  @IsOptional()
  currentOdometer?: number;

  @IsString()
  @IsNotEmpty()
  odometerUnit!: string;
}

export class CreateMachineProfileDto {
  @IsString()
  @IsNotEmpty()
  machineType!: string;

  @IsNumber()
  @IsOptional()
  powerRatingKw?: number;

  @IsNumber()
  @IsOptional()
  voltage?: number;

  @IsNumber()
  @IsOptional()
  operatingPressure?: number;

  @IsNumber()
  @IsOptional()
  maxRpm?: number;

  @IsString()
  @IsOptional()
  safetyClass?: string;

  @IsBoolean()
  @IsOptional()
  requiresLockoutTagout?: boolean;
}

export class CreateAssetDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @IsEnum(AssetStatus)
  status!: AssetStatus;

  @IsEnum(AssetOwnership)
  ownership!: AssetOwnership;

  /** Without it, the only site of the tenant is used. */
  // Loose, like the database: it also stores ids without a UUID version.
  @IsUUID('loose')
  @IsOptional()
  siteId?: string;

  @IsBoolean()
  @IsOptional()
  requiresCalibration?: boolean;

  @IsString()
  @IsOptional()
  currencyCode?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateVehicleProfileDto)
  vehicleProfile?: CreateVehicleProfileDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateMachineProfileDto)
  machineProfile?: CreateMachineProfileDto;
}

/** Sets how the tenant holds an asset, and its contract. The answer carries the contract as `ownershipContractRef`. */
export class LinkAssetContractRequest {
  @IsEnum(AssetOwnership)
  ownership!: AssetOwnership;

  /** Null for no contract. It must be sent, so that leaving it out by mistake does not remove a contract. */
  @ValidateIf((request: LinkAssetContractRequest) => request.contractId !== null)
  // Loose, like the database: it also stores ids without a UUID version.
  @IsUUID('loose')
  contractId!: string | null;
}

export class AssetResponseDto {
  id!: string;
  name!: string;
  serialNumber?: string;
  description?: string;
  categoryId!: string;
  status!: AssetStatus;
  ownership!: AssetOwnership;
  /** The id of the service contract the asset is rented, leased or maintained under. */
  ownershipContractRef?: string;
  requiresCalibration!: boolean;
  currencyCode?: string;
  vehicleProfile?: any;
  machineProfile?: any;
  version!: number;
  createdAt!: string;
  updatedAt!: string;
}

export class InitiateTransferDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  toSiteId!: string;

  @IsString()
  @IsNotEmpty()
  reason!: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsOptional()
  transferredBy?: string;
}

export class ReceiveTransferDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  receivedBy!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class AssetTransferResponseDto {
  id!: string;
  assetId!: string;
  fromSiteId!: string;
  toSiteId!: string;
  transferredBy!: string;
  transferredAt!: string;
  reason!: string;
  status!: string;
  receivedBy?: string;
  receivedAt?: string;
  notes?: string;
}

export class ReportDowntimeDto extends BaseRequest {
  @IsEnum(DowntimeCauseCategory)
  causeCategory!: DowntimeCauseCategory;

  @IsString()
  @IsNotEmpty()
  reportedBy!: string;

  @IsString()
  @IsOptional()
  impactDescription?: string;

  @IsBoolean()
  @IsOptional()
  isPlanned?: boolean;

  @IsString()
  @IsOptional()
  workOrderId?: string;
}

export class ResolveDowntimeDto extends BaseRequest {
  @IsString()
  @IsOptional()
  notes?: string;
}

export class DowntimeResponseDto {
  id!: string;
  assetId!: string;
  startedAt!: string;
  endedAt?: string;
  durationMinutes?: number;
  causeCategory!: string;
  reportedBy!: string;
  isPlanned!: boolean;
}

export class AssetMetricsResponseDto {
  mttrMinutes!: number;
  mtbfMinutes!: number;
  availabilityPercent!: number;
  totalDowntimeMinutes!: number;
  failureCount!: number;
}

export class InitiateAssetDecisionDto {
  decisionType!: string;
  rootCauseAnalysis!: string;
  failureMode?: string;
  recommendations?: string;
  salvageValue?: number;
  disposalCost?: number;
  replacementAssetId?: string;
  workOrderId?: string;
  createdBy!: string;
  decommission?: boolean;
}

export class AssetDecisionResponseDto {
  id!: string;
  assetId!: string;
  decisionType!: string;
  rootCauseAnalysis!: string;
  failureMode?: string;
  recommendations?: string;
  salvageValue?: number;
  disposalCost?: number;
  replacementAssetId?: string;
  workOrderId?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdBy!: string;
  createdAt!: string;
}
