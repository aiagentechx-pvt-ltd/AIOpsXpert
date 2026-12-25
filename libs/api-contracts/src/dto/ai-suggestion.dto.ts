import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
import { BaseRequest } from '../base';

class DecideAiSuggestionRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  decidedBy!: string;

  /** The version the user saw; a different stored version means the suggestion changed since then. */
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class ApproveAiSuggestionRequest extends DecideAiSuggestionRequest {
  @IsString()
  @IsOptional()
  reason?: string;
}

export class RejectAiSuggestionRequest extends DecideAiSuggestionRequest {
  @IsString()
  @IsNotEmpty()
  reason!: string;
}
