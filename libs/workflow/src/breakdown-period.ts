import { BreakdownPeriodPreset, ValidationError } from '@aiopsxpert/domain';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);

/** The longest custom period, counting both its first and its last day. */
export const MAX_BREAKDOWN_RANGE_DAYS = 92;

const DATE_FORMAT = 'YYYY-MM-DD';
const HOUR_MS = 60 * 60 * 1000;

export interface BreakdownPeriodInput {
  preset: BreakdownPeriodPreset;
  /** First and last day of a `custom` period, as real calendar dates in YYYY-MM-DD form. */
  fromDate?: string;
  toDate?: string;
}

/** `reportedFrom` is included, `reportedTo` is not. */
export interface BreakdownPeriod {
  reportedFrom: Date;
  reportedTo: Date;
}

interface CalendarDays {
  firstDay: string;
  lastDay: string;
}

/**
 * Turns a period preset or custom dates into instants, by the calendar of the tenant's time zone.
 * Throws a ValidationError naming the field when a custom period is incomplete, reversed, too long or in the future.
 */
export function resolveBreakdownPeriod(input: BreakdownPeriodInput, timeZone: string, now: Date): BreakdownPeriod {
  const today = dayjs(now).tz(timeZone).format(DATE_FORMAT);
  const { firstDay, lastDay } = daysOfPeriod(input, today);
  return { reportedFrom: startOfDay(firstDay, timeZone), reportedTo: startOfDay(addDays(lastDay, 1), timeZone) };
}

function daysOfPeriod({ preset, fromDate, toDate }: BreakdownPeriodInput, today: string): CalendarDays {
  switch (preset) {
    case 'today':
      return { firstDay: today, lastDay: today };
    case 'yesterday':
      return { firstDay: addDays(today, -1), lastDay: addDays(today, -1) };
    case 'last_7_days':
      // Today is the seventh day.
      return { firstDay: addDays(today, -6), lastDay: today };
    case 'this_month':
      return { firstDay: dayjs.utc(today).startOf('month').format(DATE_FORMAT), lastDay: today };
    case 'custom':
      return customDays(fromDate, toDate, today);
  }
}

function customDays(fromDate: string | undefined, toDate: string | undefined, today: string): CalendarDays {
  if (!fromDate) throw new ValidationError('fromDate is missing from the custom period');
  if (!toDate) throw new ValidationError('toDate is missing from the custom period');
  // Dates in YYYY-MM-DD form sort as text in calendar order.
  if (fromDate > toDate) throw new ValidationError(`fromDate ${fromDate} is after toDate ${toDate}`);
  if (toDate > today) throw new ValidationError(`toDate ${toDate} is after today, ${today}`);

  const dayCount = dayjs.utc(toDate).diff(dayjs.utc(fromDate), 'day') + 1;
  if (dayCount > MAX_BREAKDOWN_RANGE_DAYS) {
    throw new ValidationError(
      `fromDate ${fromDate} makes the period ${dayCount} days long, over the limit of ${MAX_BREAKDOWN_RANGE_DAYS}`,
    );
  }
  return { firstDay: fromDate, lastDay: toDate };
}

// Counted in UTC, where every day has 24 hours, so a clock change cannot skip or repeat a date.
function addDays(date: string, dayCount: number): string {
  return dayjs.utc(date).add(dayCount, 'day').format(DATE_FORMAT);
}

function startOfDay(date: string, timeZone: string): Date {
  const midnight = dayjs.tz(`${date}T00:00:00`, timeZone);
  // Where the clocks go back over midnight it comes twice, and dayjs returns the second one. The first is an hour
  // earlier and still on the same date; on any other day an hour earlier is the day before.
  const hourBefore = dayjs(midnight.valueOf() - HOUR_MS).tz(timeZone);
  return hourBefore.format(DATE_FORMAT) === date ? hourBefore.toDate() : midnight.toDate();
}
