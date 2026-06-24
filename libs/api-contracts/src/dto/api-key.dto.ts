import { IsString, IsNotEmpty, IsOptional, IsEnum, IsObject, IsDate } from 'class-validator';
import { BaseRequest } from '../index';
import { ApiKeyScope, JsonObject } from '@aiopsxpert/domain';

export class CreateApiKeyRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(ApiKeyScope)
  scope!: ApiKeyScope;

  @IsObject()
  @IsOptional()
  permissions?: Record<string, any>;

  @IsString()
  @IsOptional()
  expiresAt?: string;

  @IsString()
  @IsNotEmpty()
  createdBy!: string;
}

export class ApiKeyResponse {
  id!: string;
  name!: string;
  prefix!: string;
  scope!: ApiKeyScope;
  permissions!: JsonObject;
  createdAt!: Date;
  lastUsedAt?: Date;
  expiresAt?: Date;
  isActive!: boolean;
}
