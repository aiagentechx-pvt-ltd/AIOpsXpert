import { BreakdownPeriodPreset, WorkOrderPriority, WorkOrderStatus } from '@aiopsxpert/domain';
import type { BreakdownAnalyticsQueryDto } from '@aiopsxpert/api-contracts';

// The API checks the same rules. They are repeated here because the libraries that hold them do not run in a browser:
// - presets, date form, statuses, number of values and length of an id: libs/api-contracts/src/dto/breakdown-control-center.dto.ts
// - the checks on a custom period: libs/workflow/src/breakdown-period.ts
export const PERIOD_PRESETS: readonly BreakdownPeriodPreset[] = ['today', 'yesterday', 'last_7_days', 'this_month', 'custom'];
export const MAX_FILTER_VALUES = 50;
export const MAX_RANGE_DAYS = 92;
const MAX_ID_LENGTH = 64;
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Where each day starts first (UTC+14). */
const EARLIEST_TIME_ZONE = 'Pacific/Kiritimati';

const FILTER_FIELDS = [
  'siteIds',
  'assetIds',
  'assetCategoryIds',
  'breakdownReasonIds',
  'technicianUserIds',
  'priorities',
  'statuses',
] as const;
export type BreakdownFilterField = (typeof FILTER_FIELDS)[number];

const PRIORITIES = Object.values(WorkOrderPriority);
const STATUSES = Object.values(WorkOrderStatus).filter(
  (status) => status !== WorkOrderStatus.Draft && status !== WorkOrderStatus.Cancelled
);

export type PeriodChoice = Pick<BreakdownAnalyticsQueryDto, 'preset' | 'fromDate' | 'toDate'>;

/** An empty list means the filter is not set. */
export type BreakdownQuery = PeriodChoice & Required<Pick<BreakdownAnalyticsQueryDto, BreakdownFilterField>>;

export type RangeProblem = 'incomplete' | 'reversed' | 'inFuture' | 'tooLong';

/** Reads the address bar and leaves out what the API would refuse. The custom period can still have a problem: see `findRangeProblem`. */
export function readBreakdownQuery(params: URLSearchParams): BreakdownQuery {
  return {
    ...readPeriod(params),
    siteIds: readIds(params, 'siteIds'),
    assetIds: readIds(params, 'assetIds'),
    assetCategoryIds: readIds(params, 'assetCategoryIds'),
    breakdownReasonIds: readIds(params, 'breakdownReasonIds'),
    technicianUserIds: readIds(params, 'technicianUserIds'),
    priorities: PRIORITIES.filter((priority) => params.getAll('priorities').includes(priority)),
    statuses: STATUSES.filter((status) => params.getAll('statuses').includes(status)),
  };
}

/** Why a custom period cannot be sent, or undefined when it can. Send no request while there is a problem. */
export function findRangeProblem({ preset, fromDate, toDate }: PeriodChoice, today: string): RangeProblem | undefined {
  if (preset !== 'custom') return undefined;
  if (!fromDate || !toDate) return 'incomplete';
  // Dates in YYYY-MM-DD form sort as text in calendar order.
  if (fromDate > toDate) return 'reversed';
  if (toDate > today) return 'inFuture';

  const dayCount = (Date.parse(toDate) - Date.parse(fromDate)) / DAY_MS + 1;
  return dayCount > MAX_RANGE_DAYS ? 'tooLong' : undefined;
}

/**
 * The current day as YYYY-MM-DD. Until the tenant's time zone is known it is the latest day anywhere,
 * so that a day that has started for the tenant is never refused; the API checks again.
 */
export function todayIn(timeZone: string | undefined, now: Date): string {
  // Swedish dates are written as YYYY-MM-DD.
  return new Intl.DateTimeFormat('sv-SE', { timeZone: timeZone ?? EARLIEST_TIME_ZONE }).format(now);
}

/** Replaces the period. Dates are kept only for a custom period. */
export function withPeriod(params: URLSearchParams, { preset, fromDate, toDate }: PeriodChoice): URLSearchParams {
  const changed = new URLSearchParams(params);
  ['preset', 'fromDate', 'toDate'].forEach((name) => changed.delete(name));
  changed.append('preset', preset);
  if (preset === 'custom' && fromDate) changed.append('fromDate', fromDate);
  if (preset === 'custom' && toDate) changed.append('toDate', toDate);
  return changed;
}

/** Adds the value to the filter, or removes it when it is already there. A full filter takes no more values. */
export function withFilterToggled(params: URLSearchParams, field: BreakdownFilterField, value: string): URLSearchParams {
  const chosen = readIds(params, field);
  const kept = chosen.filter((each) => each !== value);
  const isAdding = kept.length === chosen.length;
  if (isAdding && chosen.length >= MAX_FILTER_VALUES) return params;

  const changed = new URLSearchParams(params);
  changed.delete(field);
  kept.forEach((each) => changed.append(field, each));
  if (isAdding) changed.append(field, value);
  return changed;
}

/** Whether any filter besides the period is set. */
export function hasAnyFilter(query: BreakdownQuery): boolean {
  // Every filter holds a list, and the fields of the period do not.
  return Object.values(query).some((value) => Array.isArray(value) && value.length > 0);
}

/** Clears every filter and keeps the period. */
export function withoutFilters(params: URLSearchParams): URLSearchParams {
  const changed = new URLSearchParams(params);
  FILTER_FIELDS.forEach((field) => changed.delete(field));
  return changed;
}

function readPeriod(params: URLSearchParams): PeriodChoice {
  const preset = PERIOD_PRESETS.find((known) => known === params.get('preset')) ?? 'today';
  if (preset !== 'custom') return { preset };
  return { preset, fromDate: readDate(params, 'fromDate'), toDate: readDate(params, 'toDate') };
}

function readDate(params: URLSearchParams, name: string): string | undefined {
  const text = params.get(name) ?? '';
  if (!CALENDAR_DATE_PATTERN.test(text)) return undefined;
  // A day such as 2026-02-30 is either refused or moved to March, so it never comes back as the same text.
  const date = new Date(`${text}T00:00:00Z`);
  const isRealDate = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
  return isRealDate ? text : undefined;
}

function readIds(params: URLSearchParams, field: BreakdownFilterField): string[] {
  const ids = params.getAll(field).filter((id) => id !== '' && id.length <= MAX_ID_LENGTH);
  return [...new Set(ids)].slice(0, MAX_FILTER_VALUES);
}
