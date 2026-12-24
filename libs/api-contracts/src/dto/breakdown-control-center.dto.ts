import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { WorkOrderPriority, WorkOrderStatus } from '@aiopsxpert/domain';

const PERIOD_PRESETS = ['today', 'yesterday', 'last_7_days', 'this_month', 'custom'] as const;
// Used with the strict ISO check: the pattern refuses a time part, the check refuses days such as 2026-02-30.
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const FILTER_MAX_VALUES = 50;
const FILTER_ID_MAX_LENGTH = 64;

/** The statuses a breakdown can be filtered by. Draft and cancelled breakdowns are never shown. */
export const BREAKDOWN_FILTER_STATUSES: readonly WorkOrderStatus[] = [
  WorkOrderStatus.Created,
  WorkOrderStatus.Assigned,
  WorkOrderStatus.InProgress,
  WorkOrderStatus.Paused,
  WorkOrderStatus.Reopened,
  WorkOrderStatus.Completed,
  WorkOrderStatus.Approved,
];

// The API's query parser delivers one value as a string, and more than 20 as an object keyed 0, 1, 2 and so on.
const readAsList = ({ value }: { value: unknown }): unknown[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'object' && value !== null) return Object.values(value);
  return [value];
};

/** Period and filters of the Breakdown Control Center. The tenant comes from the token, so there is no tenantId. */
export class BreakdownAnalyticsQueryDto {
  @IsIn(PERIOD_PRESETS)
  preset: (typeof PERIOD_PRESETS)[number] = 'today';

  /** First day of a custom period, as YYYY-MM-DD in the tenant's time zone. */
  @ValidateIf((query: BreakdownAnalyticsQueryDto) => query.preset === 'custom' || query.fromDate !== undefined)
  @Matches(CALENDAR_DATE_PATTERN, { message: 'fromDate must be a date in YYYY-MM-DD form' })
  @IsISO8601({ strict: true })
  fromDate?: string;

  /** Last day of a custom period, included, as YYYY-MM-DD in the tenant's time zone. */
  @ValidateIf((query: BreakdownAnalyticsQueryDto) => query.preset === 'custom' || query.toDate !== undefined)
  @Matches(CALENDAR_DATE_PATTERN, { message: 'toDate must be a date in YYYY-MM-DD form' })
  @IsISO8601({ strict: true })
  toDate?: string;

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(FILTER_ID_MAX_LENGTH, { each: true })
  @IsOptional()
  siteIds?: string[];

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(FILTER_ID_MAX_LENGTH, { each: true })
  @IsOptional()
  assetIds?: string[];

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(FILTER_ID_MAX_LENGTH, { each: true })
  @IsOptional()
  assetCategoryIds?: string[];

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(FILTER_ID_MAX_LENGTH, { each: true })
  @IsOptional()
  breakdownReasonIds?: string[];

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(FILTER_ID_MAX_LENGTH, { each: true })
  @IsOptional()
  technicianUserIds?: string[];

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsEnum(WorkOrderPriority, { each: true })
  @IsOptional()
  priorities?: WorkOrderPriority[];

  @Transform(readAsList)
  @IsArray()
  @ArrayMaxSize(FILTER_MAX_VALUES)
  @IsIn(BREAKDOWN_FILTER_STATUSES, { each: true })
  @IsOptional()
  statuses?: WorkOrderStatus[];
}

export interface BreakdownSummaryResponse {
  /** The period the figures cover: `from` is included, `to` is not. Both are UTC instants in ISO 8601 form. */
  range: { from: string; to: string; timeZone: string };
  /** Minutes are not rounded. An average or mean is null when no breakdown counts towards it. */
  kpis: {
    breakdownCount: number;
    /** Downtime runs from reported to resolved, or to server time while the breakdown is open. */
    totalDowntimeMinutes: number;
    averageDowntimeMinutes: number | null;
    /** From reported to started. */
    meanTimeToRespondMinutes: number | null;
    /** From started to resolved (MTTR). */
    meanTimeToRepairMinutes: number | null;
    /** Created, assigned, in progress, paused or reopened. */
    openCount: number;
    /** Completed or approved. */
    resolvedCount: number;
    /** Open or resolved breakdowns past their priority's response or repair target. A priority without a target is never past SLA. */
    pastSlaCount: number;
  };
}

export interface BreakdownFilterOption {
  id: string;
  name: string;
}

/** What each filter can be set to, limited to the sites the user may see. */
export interface BreakdownFilterOptionsResponse {
  sites: BreakdownFilterOption[];
  assets: BreakdownFilterOption[];
  assetCategories: BreakdownFilterOption[];
  breakdownReasons: BreakdownFilterOption[];
  technicians: BreakdownFilterOption[];
  priorities: WorkOrderPriority[];
  statuses: readonly WorkOrderStatus[];
}
