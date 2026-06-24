import { IsString, IsNotEmpty, IsEnum, IsArray, IsBoolean, IsOptional } from 'class-validator';
import { BaseRequest } from '../index';
import { DesignationTier, RoleType } from '@aiopsxpert/domain';

export class CreateDesignationRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsArray()
  @IsEnum(RoleType, { each: true })
  defaultRoleTypes!: RoleType[];

  @IsEnum(DesignationTier)
  tier!: DesignationTier;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateDesignationRequest extends BaseRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsArray()
  @IsEnum(RoleType, { each: true })
  @IsOptional()
  defaultRoleTypes?: RoleType[];

  @IsEnum(DesignationTier)
  @IsOptional()
  tier?: DesignationTier;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export interface DesignationResponse {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  defaultRoleTypes: RoleType[];
  tier: DesignationTier;
  isActive: boolean;
}
