import { IsString, IsNotEmpty, IsEnum, IsArray, IsNumber, IsOptional, IsDateString } from 'class-validator';
import { BaseRequest } from '../index';
import { UserRole, WorkerSessionStatus } from '@aiopsxpert/domain';

export class CreateUserRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(UserRole)
  @IsNotEmpty()
  role!: UserRole;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  skills?: string[];

  @IsNumber()
  @IsOptional()
  skillLevel?: number;
}

export class CreatePoolRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  locationIds?: string[];

  @IsEnum(UserRole)
  @IsNotEmpty()
  skillType!: UserRole;
}

export class CreateWorkerSessionRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  poolId!: string;

  @IsString()
  @IsNotEmpty()
  workDate!: string;

  @IsDateString()
  @IsNotEmpty()
  shiftStart!: string;

  @IsDateString()
  @IsNotEmpty()
  shiftEnd!: string;

  @IsEnum(WorkerSessionStatus)
  @IsOptional()
  status?: WorkerSessionStatus;
}
