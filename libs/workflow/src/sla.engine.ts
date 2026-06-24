import { BusinessCalendar, Holiday, WoTask, WoTaskStatus } from '@aiopsxpert/domain';
import dayjs from 'dayjs';

import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import isBetween from 'dayjs/plugin/isBetween';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isBetween);


export class SlaEngine {
  /**
   * Calculates the consumed SLA minutes for a task, respecting the business calendar,
   * holidays, and timezone. It also subtracts any pause durations.
   */
  static calculateConsumedSlaMinutes(
    task: WoTask,
    calendar: BusinessCalendar,
    holidays: Holiday[],
    now: Date = new Date()
  ): number {
    if (!task.startedAt) return 0;

    const end = [WoTaskStatus.Completed, WoTaskStatus.UnableToFix].includes(task.status) && task.completedAt 
      ? task.completedAt 
      : now;

    let grossBusinessMinutes = this.calculateBusinessMinutes(task.startedAt, end, calendar, holidays);

    // Subtract paused time (total pause duration already computed)
    const pauseToSubtract = task.totalPauseDurationMinutes ?? 0;
    
    // If currently paused, we must also subtract the duration of the current pause
    // (but only the business hours portion of that pause)
    let currentPauseBusinessMinutes = 0;
    if (task.isPaused && task.currentPauseStartedAt) {
       currentPauseBusinessMinutes = this.calculateBusinessMinutes(task.currentPauseStartedAt, end, calendar, holidays);
    }

    const netConsumed = grossBusinessMinutes - pauseToSubtract - currentPauseBusinessMinutes;
    return Math.max(0, netConsumed); // Cannot be negative
  }

  /**
   * Core algorithm: Computes exact business minutes between two UTC dates, mapped to the
   * specific timezone of the client's site, excluding non-working days, non-working hours, and holidays.
   */
  static calculateBusinessMinutes(
    startUtc: Date,
    endUtc: Date,
    calendar: BusinessCalendar,
    holidays: Holiday[]
  ): number {
    if (startUtc >= endUtc) return 0;

    if (calendar.is24x7) {
      return dayjs(endUtc).diff(dayjs(startUtc), 'minute');
    }

    const tz = calendar.timezone || 'UTC';
    
    let start = dayjs(startUtc).tz(tz);
    const end = dayjs(endUtc).tz(tz);
    
    let totalMinutes = 0;
    
    // Parse start and end times for work hours (e.g., '09:00', '17:00')
    const [startHour, startMin] = calendar.workStartTime.split(':').map(Number);
    const [endHour, endMin] = calendar.workEndTime.split(':').map(Number);

    const holidayDates = holidays.map(h => dayjs.utc(h.date).format('YYYY-MM-DD'));

    let currentDay = start.startOf('day');
    const endDay = end.startOf('day');

    while (currentDay.isBefore(endDay) || currentDay.isSame(endDay)) {
      const dayOfWeek = currentDay.day(); // 0 is Sunday, 1 is Monday
      const dateStr = currentDay.format('YYYY-MM-DD');

      const isWorkDay = calendar.workDays.includes(dayOfWeek);
      const isHoliday = holidayDates.includes(dateStr);

      if (isWorkDay && !isHoliday) {
        let workStart = currentDay.hour(startHour).minute(startMin).second(0).millisecond(0);
        let workEnd = currentDay.hour(endHour).minute(endMin).second(0).millisecond(0);

        // If this is the first day, the work cannot start before the actual start time
        if (currentDay.isSame(start.startOf('day'))) {
          if (start.isAfter(workStart)) workStart = start;
        }

        // If this is the last day, the work cannot end after the actual end time
        if (currentDay.isSame(endDay)) {
          if (end.isBefore(workEnd)) workEnd = end;
        }

        // Add overlap minutes
        if (workEnd.isAfter(workStart)) {
          totalMinutes += workEnd.diff(workStart, 'minute');
        }
      }

      currentDay = currentDay.add(1, 'day');
    }

    return totalMinutes;
  }
}
