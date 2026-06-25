import { IsString, IsOptional } from 'class-validator';

export class BaseRequest {
  @IsString()
  @IsOptional()
  tenantId?: string;
}

export interface BaseResponse<T = any> {
  success: boolean;
  data?: T;
  intlCode?: string;
  error?: any;
}
