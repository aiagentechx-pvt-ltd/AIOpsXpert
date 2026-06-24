import { IsNumber, IsNotEmpty, IsUUID, IsOptional, IsDateString, IsString } from 'class-validator';
import { BaseRequest } from '../index';

export class CreateOeeRecordRequest extends BaseRequest {
  @IsUUID()
  @IsNotEmpty()
  assetId!: string;

  @IsUUID()
  @IsNotEmpty()
  siteId!: string;

  @IsDateString()
  date!: string;

  @IsString()
  @IsOptional()
  shiftId?: string;

  @IsNumber()
  plannedProductionTime!: number;

  @IsNumber()
  actualRunTime!: number;

  @IsNumber()
  idealCycleTime!: number;

  @IsNumber()
  totalPieces!: number;

  @IsNumber()
  goodPieces!: number;
}

export class OeeSummaryResponse {
  assetId!: string;
  availability!: number;
  performance!: number;
  quality!: number;
  oee!: number;
  date!: Date;
}


export class LogProductionRunRequest extends BaseRequest {
  @IsUUID()
  @IsNotEmpty()
  assetId!: string;

  @IsUUID()
  @IsNotEmpty()
  siteId!: string;

  @IsDateString()
  startTime!: string;

  @IsDateString()
  @IsOptional()
  endTime?: string;

  @IsNumber()
  plannedProductionTimeMinutes!: number;

  @IsNumber()
  idealCycleTimeSeconds!: number;

  @IsNumber()
  totalPiecesProduced!: number;

  @IsNumber()
  goodPiecesProduced!: number;

  @IsString()
  @IsOptional()
  operatorId?: string;

  @IsString()
  @IsOptional()
  remarks?: string;
}
