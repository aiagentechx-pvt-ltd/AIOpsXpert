import { IsString, IsNotEmpty, IsEnum, IsObject } from 'class-validator';
import { BaseRequest } from '../index';
import { DataImportStatus, DataImportEntityType, JsonObject } from '@aiopsxpert/domain';

export class DataImportResponse {
  id!: string;
  entityType!: DataImportEntityType;
  fileName!: string;
  status!: DataImportStatus;
  totalRows!: number;
  validRows!: number;
  errorRows!: number;
  errors?: JsonObject;
  createdAt!: Date;
  completedAt?: Date;
}
