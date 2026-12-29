import type { BreakdownSummaryResponse } from '@aiopsxpert/api-contracts';

const NO_VALUE = '—';

/** Minutes with one decimal, or a dash when there is nothing to take a mean of. */
export function formatMinutes(minutes: number | null, locale: string): string {
  if (minutes === null) return NO_VALUE;
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(minutes);
}

export function formatCount(count: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(count);
}

/** The first and last day of the period, or one day when they are the same. */
export function formatPeriod({ from, to, timeZone }: BreakdownSummaryResponse['range'], locale: string): string {
  // `to` is the start of the day after the period.
  const lastMoment = new Date(Date.parse(to) - 1);
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).formatRange(new Date(from), lastMoment);
}
