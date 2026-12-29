import { RecurrenceEngine } from './recurrence.engine';
import { inTimeZone } from './in-time-zone.test';
import {
  BusinessCalendar,
  Holiday,
  ShutdownWindow,
  MaintenanceSchedule,
  IntervalType,
  PmCategory,
  PmScheduleStatus,
} from '@aiopsxpert/domain';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

describe('RecurrenceEngine', () => {
  let engine: RecurrenceEngine;

  beforeEach(() => {
    engine = new RecurrenceEngine();
  });

  describe('getNextOccurrences', () => {
    it('should calculate next occurrences based on rrule and timezone', () => {
      // FREQ=MONTHLY;BYMONTHDAY=1 -> 1st of every month
      const rrule = 'FREQ=MONTHLY;BYMONTHDAY=1';
      const after = new Date('2026-01-15T00:00:00Z');
      const occurrences = engine.getNextOccurrences(rrule, after, 'UTC', 3);

      expect(occurrences).toHaveLength(3);
      expect(occurrences[0].toISOString()).toBe('2026-02-01T00:00:00.000Z');
      expect(occurrences[1].toISOString()).toBe('2026-03-01T00:00:00.000Z');
      expect(occurrences[2].toISOString()).toBe('2026-04-01T00:00:00.000Z');
    });

    describe.each(['UTC', 'Asia/Kolkata'])('on a server in %s', (serverTimeZone) => {
      const run = new Date('2026-12-10T10:00:00Z');

      it.each(['UTC', 'America/New_York', 'Asia/Kolkata'])(
        `#406 TC1 a daily rule is due once a day, at the time of the run: %s, server in ${serverTimeZone}`,
        (timeZone) => {
          inTimeZone(serverTimeZone, () => {
            expect(engine.getNextOccurrences('FREQ=DAILY', run, timeZone, 2)).toEqual([
              new Date('2026-12-11T10:00:00Z'),
              new Date('2026-12-12T10:00:00Z'),
            ]);
          });
        },
      );

      it(`#406 a rule keeps its hour in the time zone of the tenant, server in ${serverTimeZone}`, () => {
        inTimeZone(serverTimeZone, () => {
          const everyShift = 'DTSTART:20260101T060000Z\nRRULE:FREQ=HOURLY;INTERVAL=8';

          expect(engine.getNextOccurrences(everyShift, run, 'Asia/Kolkata', 2)).toEqual([
            new Date('2026-12-10T22:00:00+05:30'),
            new Date('2026-12-11T06:00:00+05:30'),
          ]);
        });
      });

      it(`#406 a rule with a zone and an exception keeps both, server in ${serverTimeZone}`, () => {
        inTimeZone(serverTimeZone, () => {
          const dailyExceptTomorrow = [
            'DTSTART;TZID=America/New_York:20260101T060000',
            'RRULE:FREQ=DAILY',
            'EXDATE;TZID=America/New_York:20261211T060000',
          ].join('\n');

          expect(engine.getNextOccurrences(dailyExceptTomorrow, run, 'America/New_York', 2)).toEqual([
            new Date('2026-12-10T06:00:00-05:00'),
            new Date('2026-12-12T06:00:00-05:00'),
          ]);
        });
      });

      it(`#406 a daily rule keeps its local time when the clocks change, server in ${serverTimeZone}`, () => {
        inTimeZone(serverTimeZone, () => {
          const beforeTheChange = new Date('2026-03-07T09:00:00Z');

          expect(engine.getNextOccurrences('FREQ=DAILY', beforeTheChange, 'America/New_York', 1)).toEqual([
            new Date('2026-03-08T08:00:00Z'),
          ]);
        });
      });
    });

    it('should validate valid rrule', () => {
      const result = engine.validateRRule('FREQ=WEEKLY;BYDAY=MO,WE,FR');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid rrule', () => {
      const result = engine.validateRRule('FREQ=INVALID;BYDAY=MO,WE,FR');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('calculateNextDueDate', () => {
    const baseSchedule: Partial<MaintenanceSchedule> = {
      intervalType: IntervalType.Days,
      intervalValue: 10,
    };

    it('should add days correctly respecting timezone', () => {
      const lastCompletion = new Date('2026-01-01T10:00:00Z'); // 3:30 PM IST
      const nextDate = engine.calculateNextDueDate(baseSchedule as MaintenanceSchedule, lastCompletion, 'Asia/Kolkata');
      // Should be 10 days later exactly
      expect(nextDate.toISOString()).toBe('2026-01-11T10:00:00.000Z');
    });

    it('should start from current time if no last completion', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-05-10T12:00:00Z'));
      const nextDate = engine.calculateNextDueDate(baseSchedule as MaintenanceSchedule, null, 'UTC');
      expect(nextDate.toISOString()).toBe('2026-05-20T12:00:00.000Z');
      vi.useRealTimers();
    });
  });

  describe('adjustForCalendar', () => {
    const calendar: BusinessCalendar = {
      id: 'cal1',
      tenantId: 't1',
      name: 'Standard Mon-Fri',
      timezone: 'UTC',
      workDays: [1, 2, 3, 4, 5], // Mon-Fri
      workStartTime: '09:00',
      workEndTime: '17:00',
      is24x7: false,
    };

    it('should shift weekend date to Monday', () => {
      const saturday = new Date('2026-05-09T10:00:00Z'); // Saturday
      const adjusted = engine.adjustForCalendar(saturday, calendar, [], []);
      expect(adjusted.getUTCDay()).toBe(1); // Monday
      expect(adjusted.toISOString()).toBe('2026-05-11T10:00:00.000Z');
    });

    it('should skip over holidays', () => {
      const monday = new Date('2026-05-11T10:00:00Z');
      const holidays: Holiday[] = [
        {
          id: 'h1',
          tenantId: 't1',
          calendarId: 'cal1',
          date: new Date('2026-05-11T00:00:00Z'),
          name: 'Holiday',
          isHalfDay: false,
        },
      ];
      const adjusted = engine.adjustForCalendar(monday, calendar, holidays, []);
      expect(adjusted.toISOString()).toBe('2026-05-12T10:00:00.000Z'); // Tuesday
    });

    describe('with a holiday on Monday 11 May 2026 in Asia/Kolkata', () => {
      const kolkataCalendar: BusinessCalendar = { ...calendar, timezone: 'Asia/Kolkata' };
      // The entity types the date as Date, but the database driver gives a date column as text.
      const holidayAsText = '2026-05-11' as unknown as Date;
      const holidayAsDate = new Date('2026-05-11T00:00:00Z');

      const holidayOn = (date: Date): Holiday => ({
        id: 'h1',
        tenantId: 't1',
        calendarId: 'cal1',
        date,
        name: 'Holiday',
        isHalfDay: false,
      });

      it.each([
        { hour: '03:00', form: 'text', holidayDate: holidayAsText },
        { hour: '03:00', form: 'a Date', holidayDate: holidayAsDate },
        { hour: '10:00', form: 'text', holidayDate: holidayAsText },
        { hour: '10:00', form: 'a Date', holidayDate: holidayAsDate },
      ])('#357 TC1 a date on a holiday moves to the next day at $hour, holiday as $form', ({ hour, holidayDate }) => {
        const monday = new Date(`2026-05-11T${hour}:00+05:30`);

        const adjusted = engine.adjustForCalendar(monday, kolkataCalendar, [holidayOn(holidayDate)], []);

        expect(adjusted).toEqual(new Date(`2026-05-12T${hour}:00+05:30`));
      });

      it.each([
        { form: 'text', holidayDate: holidayAsText },
        { form: 'a Date', holidayDate: holidayAsDate },
      ])('#357 TC2 the day after a holiday stays, holiday as $form', ({ holidayDate }) => {
        const tuesday = new Date('2026-05-12T03:00:00+05:30');

        const adjusted = engine.adjustForCalendar(tuesday, kolkataCalendar, [holidayOn(holidayDate)], []);

        expect(adjusted).toEqual(tuesday);
      });

      it('#357 a date on a half-day holiday stays', () => {
        const monday = new Date('2026-05-11T10:00:00+05:30');
        const halfDayHoliday = { ...holidayOn(holidayAsDate), isHalfDay: true };

        const adjusted = engine.adjustForCalendar(monday, kolkataCalendar, [halfDayHoliday], []);

        expect(adjusted).toEqual(monday);
      });
    });

    it('should shift past shutdown windows', () => {
      const wednesday = new Date('2026-05-13T10:00:00Z');
      const shutdowns: ShutdownWindow[] = [
        {
          id: 'sd1',
          tenantId: 't1',
          siteId: 's1',
          name: 'Plant Maint',
          startDate: new Date('2026-05-12T00:00:00Z'),
          endDate: new Date('2026-05-15T23:59:59Z'), // Ends Friday night
          reason: 'Annual',
          isRecurring: false,
        },
      ];
      const adjusted = engine.adjustForCalendar(wednesday, calendar, [], shutdowns);
      // Should skip to Saturday, then weekend logic pushes to Monday
      expect(adjusted.toISOString()).toBe('2026-05-18T00:00:00.000Z'); // Monday May 18
    });
  });

  describe('forecast', () => {
    it('should forecast dates based on interval', () => {
      const schedule: Partial<MaintenanceSchedule> = {
        intervalType: IntervalType.Days,
        intervalValue: 10,
      };
      const from = new Date('2026-05-01T00:00:00Z');
      const to = new Date('2026-05-31T00:00:00Z');
      const dates = engine.forecast(schedule as MaintenanceSchedule, from, to, 'UTC');

      expect(dates.length).toBe(3);
      expect(dates[0].toISOString()).toBe('2026-05-11T00:00:00.000Z');
      expect(dates[1].toISOString()).toBe('2026-05-21T00:00:00.000Z');
      expect(dates[2].toISOString()).toBe('2026-05-31T00:00:00.000Z');
    });

    describe('when the stored interval is below 1', () => {
      const from = new Date('2026-05-01T00:00:00Z');
      const to = new Date('2026-05-03T00:00:00Z');
      const storedSchedule: MaintenanceSchedule = {
        id: 'pm1',
        tenantId: 't1',
        version: 1,
        code: 'PM-1',
        name: 'Oil change',
        category: PmCategory.Mechanical,
        assetId: 'a1',
        siteId: 's1',
        checklistTemplateId: 'c1',
        intervalType: IntervalType.Days,
        intervalValue: 0,
        timezone: 'UTC',
        dualTriggerMode: 'time_only',
        requiresLoto: false,
        requiresPermit: false,
        status: PmScheduleStatus.Active,
        autoCreateWorkOrder: true,
        isActive: true,
      };

      it.each([0, -1])('#388 TC3 a stored interval below 1 gives no dates: %i', (intervalValue) => {
        expect(engine.forecast({ ...storedSchedule, intervalValue }, from, to, 'UTC')).toEqual([]);
      });

      it('#388 the recurrence rule still gives its dates', () => {
        const daily = { ...storedSchedule, rrule: 'DTSTART:20260501T000000Z\nRRULE:FREQ=DAILY' };

        expect(engine.forecast(daily, from, to, 'UTC')).toHaveLength(3);
      });
    });
  });
});
