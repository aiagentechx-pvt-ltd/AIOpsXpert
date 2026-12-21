import { IsString, IsNotEmpty, IsBoolean, IsOptional, IsInt, Min, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { BaseRequest } from '../base';

export const BREAKDOWN_REASON_NAME_MAX_LENGTH = 100;

// Trimmed before validation, so a name of only spaces counts as empty.
const trimName = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateBreakdownReasonRequest extends BaseRequest {
  @Transform(trimName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(BREAKDOWN_REASON_NAME_MAX_LENGTH)
  name!: string;
}

export class UpdateBreakdownReasonRequest extends BaseRequest {
  @Transform(trimName)
  @IsString()
  @IsNotEmpty()
  @MaxLength(BREAKDOWN_REASON_NAME_MAX_LENGTH)
  @IsOptional()
  name?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  /** The version the user saw; a different stored version means someone else changed the reason first. */
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export interface BreakdownReasonResponse {
  id: string;
  name: string;
  isActive: boolean;
  version: number;
}
