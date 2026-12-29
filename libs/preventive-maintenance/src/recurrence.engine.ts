import { isTimeZone } from 'class-validator';
import { BusinessCalendar, Holiday, MaintenanceSchedule, IntervalType } from '@aiopsxpert/domain';
import { ShutdownWindow } from '@aiopsxpert/domain';
import { RRule, rrulestr } from 'rrule';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

export class RecurrenceEngine {
  /**
   * The next due times of a recurrence rule after a moment. The rule counts in the local time of the time zone `tz`;
   * one without a start counts from that moment.
   * Times in the rule are local too, whatever their zone or `Z` says: `DTSTART:20260101T060000Z` is 06:00 in `tz`.
   */
  getNextOccurrences(rruleString: string, after: Date, tz: string, count: number): Date[] {
    const localAfter = toLocalClock(after, tz);
    // Read without any zone: the library would convert with the time zone of the server.
    const rule = rrulestr(withStart(rruleString, localAfter).replace(/;TZID=[^:;]+/gi, ''));
    const inTenYears = dayjs(localAfter).add(10, 'year').toDate();
    return rule
      .between(localAfter, inTenYears, false)
      .slice(0, count)
      .map((localDueAt) => fromLocalClock(localDueAt, tz));
  }

  /**
   * For simple interval schedules (no rrule), compute next due date.
   * Handles: daily, weekly, monthly, quarterly, yearly, custom interval.
   * Uses dayjs with timezone plugin for DST safety.
   */
  calculateNextDueDate(schedule: MaintenanceSchedule, lastCompletion: Date | null, tz: string): Date {
    const baseDate = lastCompletion ? dayjs.tz(lastCompletion, tz) : dayjs.tz(new Date(), tz);
    let nextDate = baseDate;

    switch (schedule.intervalType) {
      case IntervalType.Days:
        nextDate = nextDate.add(schedule.intervalValue, 'day');
        break;
      case IntervalType.Hours:
      case IntervalType.RuntimeHours:
        nextDate = nextDate.add(schedule.intervalValue, 'hour');
        break;
      // Note: Cycles and usage/meter-based don't have predictable 'time' based due dates here,
      // they depend on sensor readings. Handled separately in dual-trigger logic.
      default:
        // Default to adding days if not specific
        nextDate = nextDate.add(schedule.intervalValue, 'day');
    }

    return nextDate.toDate();
  }

  /**
   * The due time after a cycle that is done: the first planned time after `now`. Planned times count from the due time of
   * that cycle, so a late run does not move them, and those that passed in between are left out.
   * A schedule without a due time counts from `now`. To add one interval to a moment, use `calculateNextDueDate`.
   */
  calculateNextPlannedDate(schedule: MaintenanceSchedule, now: Date, tenantTimeZone: string): Date | undefined {
    const dueAt = schedule.nextDueDate ?? now;

    if (schedule.rrule) {
      // A cycle can be done before it is due.
      const after = dueAt > now ? dueAt : now;
      // Rules are read in the time zone of the tenant: an hour in a stored rule means that zone.
      const rule = withStart(schedule.rrule, toLocalClock(dueAt, tenantTimeZone));
      const [nextOccurrence] = this.getNextOccurrences(rule, after, tenantTimeZone, 1);
      return nextOccurrence;
    }

    // A stored time zone may be older than the check on saving, and an unknown one must not stop the schedule.
    const tz = isTimeZone(schedule.timezone) ? schedule.timezone : tenantTimeZone;
    // Steps of such an interval would never reach a later time.
    if (schedule.intervalValue < 1) return this.calculateNextDueDate(schedule, now, tz);

    if (schedule.intervalType === IntervalType.Hours) {
      return addIntervalsUntilAfter(dueAt, schedule.intervalValue * HOUR_IN_MS, now);
    }
    // The run plans only schedules in hours or days. Days are added on the local clock, so that the clock time stays when the clocks change.
    const localDueAt = addIntervalsUntilAfter(toLocalClock(dueAt, tz), schedule.intervalValue * DAY_IN_MS, toLocalClock(now, tz));
    return fromLocalClock(localDueAt, tz);
  }

  /**
   * Checks if a date falls in a shutdown window or holiday.
   * If so, shifts to next available work day using business calendar.
   */
  adjustForCalendar(date: Date, calendar: BusinessCalendar, holidays: Holiday[], shutdowns: ShutdownWindow[]): Date {
    let adjustedDate = dayjs.tz(date, calendar.timezone);

    let needsAdjustment = true;
    let iterations = 0; // Prevent infinite loops

    while (needsAdjustment && iterations < 30) {
      needsAdjustment = false;
      iterations++;

      // Check Shutdowns
      for (const shutdown of shutdowns) {
        if (
          adjustedDate.isAfter(dayjs(shutdown.startDate).subtract(1, 'second')) &&
          adjustedDate.isBefore(dayjs(shutdown.endDate).add(1, 'second'))
        ) {
          // Move past the shutdown
          adjustedDate = dayjs(shutdown.endDate).tz(calendar.timezone).add(1, 'day').startOf('day');
          needsAdjustment = true;
          break;
        }
      }

      if (needsAdjustment) continue;

      // Check Holidays
      // A holiday is a date without a time (text or midnight UTC), so it is read in UTC and compared as text.
      const calendarDate = adjustedDate.format('YYYY-MM-DD');
      const isHoliday = holidays.some((h) => !h.isHalfDay && dayjs.utc(h.date).format('YYYY-MM-DD') === calendarDate);
      if (isHoliday) {
        adjustedDate = adjustedDate.add(1, 'day');
        needsAdjustment = true;
        continue;
      }

      // Check Work Days (0=Sunday, 6=Saturday)
      if (calendar.workDays && calendar.workDays.length > 0) {
        const dayOfWeek = adjustedDate.day();
        if (!calendar.workDays.includes(dayOfWeek)) {
          adjustedDate = adjustedDate.add(1, 'day');
          needsAdjustment = true;
        }
      }
    }

    return adjustedDate.toDate();
  }

  /**
   * Generates a forecast of all PM occurrences for a date range.
   * Used for calendar view and resource planning.
   * A stored schedule without an rrule and with an interval below 1 cannot be planned, so it has no dates.
   */
  forecast(
    schedule: MaintenanceSchedule,
    from: Date,
    to: Date,
    tz: string,
    calendar?: BusinessCalendar,
    holidays: Holiday[] = [],
    shutdowns: ShutdownWindow[] = [],
  ): Date[] {
    const dates: Date[] = [];
    let currentDate = dayjs.tz(from, tz).toDate();
    const toDate = dayjs.tz(to, tz).toDate();

    if (schedule.rrule) {
      // Use RRule for advanced recurrences
      const rule = rrulestr(schedule.rrule, { tzid: tz });
      const occurrences = rule.between(currentDate, toDate, true);

      for (let occ of occurrences) {
        if (calendar) {
          occ = this.adjustForCalendar(occ, calendar, holidays, shutdowns);
        }
        if (dayjs(occ).isBefore(dayjs(toDate).add(1, 'second'))) {
          dates.push(occ);
        }
      }
    } else if (schedule.intervalValue >= 1) {
      // Simple interval simulation
      let nextSim = this.calculateNextDueDate(schedule, currentDate, tz);
      while (dayjs(nextSim).isBefore(dayjs(toDate).add(1, 'second'))) {
        if (calendar) {
          nextSim = this.adjustForCalendar(nextSim, calendar, holidays, shutdowns);
        }
        dates.push(nextSim);
        nextSim = this.calculateNextDueDate(schedule, nextSim, tz);
      }
    }

    return dates;
  }

  /**
   * Checks if a PM should be generated for the current shift.
   * Currently a placeholder: in a full implementation, it would check the schedule's
   * assigned shift against the current shift clock.
   */
  shouldGenerateForShift(rruleString: string | undefined, now: Date, tz: string): boolean {
    // If no rrule, we assume it's valid to generate anytime it's due
    if (!rruleString) return true;

    // For now, return true. Future: check if 'now' falls within the BYHOUR/BYMINUTE
    // constraints of the rrule if they represent shift windows.
    return true;
  }

  /**
   * Validates rrule string. Returns errors if invalid.
   */
  validateRRule(rruleString: string): { valid: boolean; errors: string[] } {
    try {
      rrulestr(rruleString);
      return { valid: true, errors: [] };
    } catch (e: any) {
      return { valid: false, errors: [e.message || 'Invalid RRule string'] };
    }
  }
}

const CLOCK_FORMAT = 'YYYY-MM-DDTHH:mm:ss';
const HOUR_IN_MS = 60 * 60 * 1000;
const DAY_IN_MS = 24 * HOUR_IN_MS;

/** The first time after `now` that lies one or more whole intervals after `start`. */
function addIntervalsUntilAfter(start: Date, intervalInMs: number, now: Date): Date {
  const passedIntervals = Math.floor((now.getTime() - start.getTime()) / intervalInMs);
  const intervals = Math.max(passedIntervals + 1, 1);
  return new Date(start.getTime() + intervals * intervalInMs);
}

/** The rule with a start, given as a local clock time. A rule that has one keeps it. */
function withStart(rruleString: string, localStart: Date): string {
  if (rruleString.includes('DTSTART')) return rruleString;
  return `DTSTART:${dayjs.utc(localStart).format('YYYYMMDDTHHmmss[Z]')}\n${rruleString}`;
}

/** What the clock in `tz` shows at a moment, written as if it were UTC. */
function toLocalClock(time: Date, tz: string): Date {
  return dayjs.utc(dayjs(time).tz(tz).format(CLOCK_FORMAT)).toDate();
}

/** The moment at which the clock in `tz` shows this. */
function fromLocalClock(clock: Date, tz: string): Date {
  return dayjs.tz(dayjs.utc(clock).format(CLOCK_FORMAT), tz).toDate();
}
