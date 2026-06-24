import { IsBoolean, IsNumber, IsOptional } from 'class-validator';

export class UpdateWoTypePolicyDto {
  @IsOptional() @IsBoolean() allowDraftStatus?: boolean;
  @IsOptional() @IsBoolean() requiresApproval?: boolean;
  @IsOptional() @IsBoolean() allowSelfAccept?: boolean;
  @IsOptional() @IsNumber() slaUrgencyMultiplier?: number;
  @IsOptional() @IsBoolean() autoEscalate?: boolean;
  @IsOptional() @IsBoolean() autoCloseDowntime?: boolean;
  @IsOptional() @IsBoolean() requiresCompletionPhoto?: boolean;
  @IsOptional() @IsBoolean() requiresBreakdownReason?: boolean;
}
