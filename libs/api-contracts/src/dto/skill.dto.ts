import { IsString, IsNotEmpty, IsBoolean, IsOptional, IsIn } from 'class-validator';
import { BaseRequest } from '../index';

export class CreateSkillRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsIn(['technical', 'safety', 'certification', 'general'])
  category!: 'technical' | 'safety' | 'certification' | 'general';

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateSkillRequest extends BaseRequest {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  @IsIn(['technical', 'safety', 'certification', 'general'])
  category?: 'technical' | 'safety' | 'certification' | 'general';

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export interface SkillResponse {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  category: 'technical' | 'safety' | 'certification' | 'general';
  isActive: boolean;
}
