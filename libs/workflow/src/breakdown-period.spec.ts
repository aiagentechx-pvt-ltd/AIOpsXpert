import { ValidationError } from '@aiopsxpert/domain';
import { describe, it, expect } from 'vitest';
import { MAX_BREAKDOWN_RANGE_DAYS, resolveBreakdownPeriod } from './index';

const HOUR_MS = 60 * 60 * 1000;
const NOON_10_MARCH = new Date('2026-03-10T12:00:00Z');

const customPeriod = (dates: { fromDate: string; toDate: string }, timeZone: string, now: Date) =>
  resolveBreakdownPeriod({ preset: 'custom', ...dates }, timeZone, now);

/** When one calendar day starts, and how many hours it lasts. */
function dayIn(timeZone: string, date: string) {
  const period = customPeriod({ fromDate: date, toDate: date }, timeZone, new Date('2026-12-31T12:00:00Z'));
  return {
    from: period.reportedFrom.toISOString(),
    hours: (period.reportedTo.getTime() - period.reportedFrom.getTime()) / HOUR_MS,
  };
}

describe('Breakdown period (#97)', () => {
  it("#97 TC1 today means the tenant's calendar day, not the server's", () => {
    // 20:00 UTC on 10 March is already 01:30 on 11 March in India.
    expect(resolveBreakdownPeriod({ preset: 'today' }, 'Asia/Kolkata', new Date('2026-03-10T20:00:00Z'))).toEqual({
      reportedFrom: new Date('2026-03-10T18:30:00Z'),
      reportedTo: new Date('2026-03-11T18:30:00Z'),
    });
  });

  it('#97 TC2 each preset covers the right days', () => {
    const now = new Date('2026-03-10T20:00:00Z');

    expect(resolveBreakdownPeriod({ preset: 'yesterday' }, 'Asia/Kolkata', now)).toEqual({
      reportedFrom: new Date('2026-03-09T18:30:00Z'),
      reportedTo: new Date('2026-03-10T18:30:00Z'),
    });
    expect(resolveBreakdownPeriod({ preset: 'last_7_days' }, 'Asia/Kolkata', now)).toEqual({
      reportedFrom: new Date('2026-03-04T18:30:00Z'),
      reportedTo: new Date('2026-03-11T18:30:00Z'),
    });
    expect(resolveBreakdownPeriod({ preset: 'this_month' }, 'Asia/Kolkata', now)).toEqual({
      reportedFrom: new Date('2026-02-28T18:30:00Z'),
      reportedTo: new Date('2026-03-11T18:30:00Z'),
    });
  });

  it('#97 TC2 on the 1st, yesterday is in the month before and this month is one day long', () => {
    const now = new Date('2026-03-01T12:00:00Z');

    expect(resolveBreakdownPeriod({ preset: 'yesterday' }, 'UTC', now)).toEqual({
      reportedFrom: new Date('2026-02-28T00:00:00Z'),
      reportedTo: new Date('2026-03-01T00:00:00Z'),
    });
    expect(resolveBreakdownPeriod({ preset: 'this_month' }, 'UTC', now)).toEqual({
      reportedFrom: new Date('2026-03-01T00:00:00Z'),
      reportedTo: new Date('2026-03-02T00:00:00Z'),
    });
  });

  it('#97 TC2 a month in which the clocks change starts and ends at local midnight', () => {
    expect(resolveBreakdownPeriod({ preset: 'this_month' }, 'America/New_York', NOON_10_MARCH)).toEqual({
      reportedFrom: new Date('2026-03-01T05:00:00Z'),
      reportedTo: new Date('2026-03-11T04:00:00Z'),
    });
  });

  it('#97 TC3 days when clocks change are 23 or 25 hours long', () => {
    expect(dayIn('America/New_York', '2026-03-08')).toEqual({ from: '2026-03-08T05:00:00.000Z', hours: 23 });
    expect(dayIn('America/New_York', '2026-11-01')).toEqual({ from: '2026-11-01T04:00:00.000Z', hours: 25 });
  });

  it('#97 TC3 a day whose midnight is skipped or comes twice starts at its first instant', () => {
    // Cairo skips from 00:00 to 01:00; Havana goes back from 01:00 to 00:00.
    expect(dayIn('Africa/Cairo', '2026-04-24')).toEqual({ from: '2026-04-23T22:00:00.000Z', hours: 23 });
    expect(dayIn('America/Havana', '2026-11-01')).toEqual({ from: '2026-11-01T04:00:00.000Z', hours: 25 });
  });

  it('#97 TC4 a reversed, too long or future custom range is refused', () => {
    const refusal = (fromDate: string, toDate: string) => () => customPeriod({ fromDate, toDate }, 'UTC', NOON_10_MARCH);

    expect(refusal('2026-03-05', '2026-03-01')).toThrow(ValidationError);
    expect(refusal('2026-03-05', '2026-03-01')).toThrow('fromDate 2026-03-05 is after toDate 2026-03-01');
    expect(refusal('2025-12-08', '2026-03-10')).toThrow(ValidationError);
    expect(refusal('2025-12-08', '2026-03-10')).toThrow('fromDate 2025-12-08 makes the period 93 days long, over the limit of 92');
    expect(refusal('2026-03-10', '2026-03-11')).toThrow(ValidationError);
    expect(refusal('2026-03-10', '2026-03-11')).toThrow('toDate 2026-03-11 is after today, 2026-03-10');
  });

  it('#97 TC4 a custom range may be exactly as long as the limit', () => {
    const { reportedFrom, reportedTo } = customPeriod({ fromDate: '2025-12-09', toDate: '2026-03-10' }, 'UTC', NOON_10_MARCH);

    expect((reportedTo.getTime() - reportedFrom.getTime()) / (24 * HOUR_MS)).toBe(MAX_BREAKDOWN_RANGE_DAYS);
  });

  it("#97 TC4 a custom range may end today by the tenant's calendar", () => {
    // It is already 11 March in India, and still 10 March in New York.
    const now = new Date('2026-03-10T20:00:00Z');

    const eleventhOfMarch = { fromDate: '2026-03-11', toDate: '2026-03-11' };

    expect(() => customPeriod(eleventhOfMarch, 'Asia/Kolkata', now)).not.toThrow();
    expect(() => customPeriod(eleventhOfMarch, 'America/New_York', now)).toThrow('toDate 2026-03-11 is after today, 2026-03-10');
  });

  it('#97 TC4 a custom range without one of its dates is refused', () => {
    expect(() => resolveBreakdownPeriod({ preset: 'custom', toDate: '2026-03-10' }, 'UTC', NOON_10_MARCH)).toThrow(
      'fromDate is missing',
    );
    expect(() => resolveBreakdownPeriod({ preset: 'custom', fromDate: '2026-03-10' }, 'UTC', NOON_10_MARCH)).toThrow(
      'toDate is missing',
    );
  });
});
