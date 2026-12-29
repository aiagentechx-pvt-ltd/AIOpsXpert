import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import { ContractCoverageType, ContractCreditModel, ServiceContractType } from '@aiopsxpert/domain';

const COST_PERIODS = ['monthly', 'quarterly', 'annually'] as const;
/** The largest values that the columns hold: numeric(12,2), numeric(14,2) and integer. */
const MAX_COST = 9_999_999_999.99;
const MAX_CREDIT_AMOUNT = 999_999_999_999.99;
const MAX_WHOLE_NUMBER = 2_147_483_647;

// Used with the strict ISO check: the pattern refuses a time part, the check refuses days such as 2026-02-30.
// The database has no year 0.
const CALENDAR_DATE_PATTERN = /^(?!0000)\d{4}-\d{2}-\d{2}$/;
const NOT_BLANK_PATTERN = /\S/;
/** The database refuses a text with a zero character. */
const NO_CONTROL_CHARACTERS_PATTERN = /^\P{Cc}*$/u;

/** The fields that a contract may leave out. `null` clears a field; one that is left out keeps its value in a change. */
class ServiceContractOptions {
  // Ids are checked loosely, like in the database: it also stores ids without a UUID version.
  @IsUUID('loose')
  @IsOptional()
  assetId?: string | null;

  @IsUUID('loose')
  @IsOptional()
  assetCategoryId?: string | null;

  @IsWholeNumber()
  @IsOptional()
  responseSlaMinutes?: number | null;

  @IsWholeNumber()
  @IsOptional()
  resolutionSlaMinutes?: number | null;

  @Matches(NO_CONTROL_CHARACTERS_PATTERN)
  @MaxLength(3)
  @IsOptional()
  currencyCode?: string | null;

  @IsAmount(MAX_COST)
  @IsOptional()
  costPerPeriod?: number | null;

  @IsIn(COST_PERIODS)
  @IsOptional()
  costPeriod?: (typeof COST_PERIODS)[number] | null;

  @IsWholeNumber()
  @IsOptional()
  renewalReminderDays?: number | null;

  @Matches(NO_CONTROL_CHARACTERS_PATTERN)
  @IsOptional()
  termsDocumentUrl?: string | null;

  /** What it counts depends on `creditModel`: money for each day or breach, or a percentage. */
  @IsAmount(MAX_CREDIT_AMOUNT)
  @IsOptional()
  creditUnitAmount?: number | null;

  @IsAmount(MAX_CREDIT_AMOUNT)
  @IsOptional()
  creditCapPerMonth?: number | null;

  @IsWholeNumber()
  @IsOptional()
  gracePeriodMinutes?: number | null;

  @IsBoolean()
  @MayBeLeftOut()
  autoRenew?: boolean;

  @IsBoolean()
  @MayBeLeftOut()
  isActive?: boolean;

  @IsEnum(ContractCreditModel)
  @MayBeLeftOut()
  creditModel?: ContractCreditModel;
}

export class CreateServiceContractRequest extends ServiceContractOptions {
  @IsContractNumber()
  contractNumber!: string;

  @IsEnum(ServiceContractType)
  contractType!: ServiceContractType;

  @IsUUID('loose')
  vendorId!: string;

  @IsEnum(ContractCoverageType)
  coverageType!: ContractCoverageType;

  /** As YYYY-MM-DD. */
  @IsCalendarDate()
  startDate!: string;

  /** The last day, as YYYY-MM-DD. */
  @IsCalendarDate()
  endDate!: string;
}

/** A change. What it leaves out keeps its value. */
export class UpdateServiceContractRequest extends ServiceContractOptions {
  @IsContractNumber()
  @MayBeLeftOut()
  contractNumber?: string;

  @IsEnum(ServiceContractType)
  @MayBeLeftOut()
  contractType?: ServiceContractType;

  @IsUUID('loose')
  @MayBeLeftOut()
  vendorId?: string;

  @IsEnum(ContractCoverageType)
  @MayBeLeftOut()
  coverageType?: ContractCoverageType;

  /** As YYYY-MM-DD. */
  @IsCalendarDate()
  @MayBeLeftOut()
  startDate?: string;

  /** The last day, as YYYY-MM-DD. */
  @IsCalendarDate()
  @MayBeLeftOut()
  endDate?: string;
}

/** Unlike `IsOptional`, it refuses `null`: the database needs a value in the field. */
function MayBeLeftOut(): PropertyDecorator {
  return ValidateIf((_request, value) => value !== undefined);
}

function IsContractNumber(): PropertyDecorator {
  return combine(
    Matches(NOT_BLANK_PATTERN, { message: '$property must not be empty' }),
    Matches(NO_CONTROL_CHARACTERS_PATTERN),
    IsString(),
  );
}

function IsCalendarDate(): PropertyDecorator {
  return combine(
    Matches(CALENDAR_DATE_PATTERN, { message: '$property must be a date in YYYY-MM-DD form' }),
    IsISO8601({ strict: true }),
  );
}

function IsWholeNumber(): PropertyDecorator {
  return combine(IsInt(), Min(0), Max(MAX_WHOLE_NUMBER));
}

/** `IsNumber` with `maxDecimalPlaces` throws on a number such as 1e-7, so the decimals are checked here. */
function IsAmount(max: number): PropertyDecorator {
  return ValidateBy({
    name: 'isAmount',
    constraints: [max],
    validator: {
      validate: (value) => typeof value === 'number' && value >= 0 && value <= max && Number(value.toFixed(2)) === value,
      defaultMessage: () => '$property must be a number from 0 to $constraint1 with at most two decimals',
    },
  });
}

function combine(...decorators: PropertyDecorator[]): PropertyDecorator {
  return (target, property) => decorators.forEach((decorate) => decorate(target, property));
}
