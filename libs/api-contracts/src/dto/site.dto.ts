import { IsString, IsNotEmpty, IsOptional, IsEnum, IsNumber, IsObject } from 'class-validator';
import { BaseRequest } from '../index';
import { SiteType } from '@aiopsxpert/domain';

export class CreateSiteDto extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  address!: string;

  @IsNumber()
  latitude!: number;

  @IsNumber()
  longitude!: number;

  @IsEnum(SiteType)
  siteType!: SiteType;

  @IsNumber()
  @IsOptional()
  geofenceRadiusMeters?: number;

  @IsString()
  @IsOptional()
  accessInstructions?: string;

  @IsObject()
  @IsOptional()
  operatingHours?: any;

  @IsString()
  @IsOptional()
  contactName?: string;

  @IsString()
  @IsOptional()
  contactPhone?: string;
}

export class SiteResponseDto {
  id!: string;
  tenantId!: string;
  name!: string;
  address!: string;
  latitude!: number;
  longitude!: number;
  siteType!: SiteType;
  geofenceRadiusMeters!: number;
  accessInstructions?: string;
  operatingHours?: any;
  contactName?: string;
  contactPhone?: string;
}
