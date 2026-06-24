import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsNumber, IsArray } from 'class-validator';
import { BaseRequest } from '../index';

export class UpsertFeatureFlagRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  featureKey!: string;

  @IsBoolean()
  isEnabled!: boolean;

  @IsNumber()
  @IsOptional()
  enabledForPercentage?: number;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  enabledForTenants?: string[];
}

export class FeatureFlagResponse {
  id!: string;
  featureKey!: string;
  isEnabled!: boolean;
  enabledForPercentage!: number;
  enabledForTenants!: string[];
}
