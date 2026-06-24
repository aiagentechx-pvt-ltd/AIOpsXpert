import { MaintenanceSchedule, IntervalType } from '@aiopsxpert/domain';
import dayjs from 'dayjs';

export class PmRecoveryEngine {
  /**
   * Decides if a missed PM should be skipped or generated.
   * Rule: If missed by > 2x interval, skip older ones and generate only the latest.
   */
  shouldSkipMissed(schedule: MaintenanceSchedule, missedDate: Date, now: Date = new Date()): boolean {
    // Only applies to time-based schedules
    if (schedule.intervalType !== IntervalType.Days) return false;
    
    const diffDays = dayjs(now).diff(dayjs(missedDate), 'day');
    // Skip if missed by more than 2x the interval
    return diffDays > (schedule.intervalValue * 2);
  }

  /**
   * Identifies the action for a missed schedule execution.
   */
  resolveRecoveryAction(schedule: MaintenanceSchedule, missedDate: Date, now: Date = new Date()): 'generate' | 'skip' {
    return this.shouldSkipMissed(schedule, missedDate, now) ? 'skip' : 'generate';
  }
}
