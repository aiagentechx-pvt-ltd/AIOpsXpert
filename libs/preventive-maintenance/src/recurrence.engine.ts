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
   * Parses rrule string and computes next N occurrences after a given date.
   * Uses IANA timezone for DST safety.
   */
  getNextOccurrences(rruleString: string, after: Date, tz: string, count: number): Date[] {
    let ruleStr = rruleString;
    if (!ruleStr.includes('DTSTART')) {
      const dtstart = dayjs(after).utc().format('YYYYMMDDTHHmmss[Z]');
      ruleStr = `DTSTART:${dtstart}\n${ruleStr}`;
    }
    const rule = rrulestr(ruleStr, { tzid: tz });
    return rule.between(after, dayjs(after).add(10, 'year').toDate(), true).slice(0, count);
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
