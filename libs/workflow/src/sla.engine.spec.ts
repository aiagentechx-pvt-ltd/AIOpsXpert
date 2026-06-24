import { BusinessCalendar, Holiday, WoTask, WoTaskStatus, UserRole } from '@aiopsxpert/domain';
import { SlaEngine } from './sla.engine';
import { describe, it, expect } from 'vitest';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);


describe('SlaEngine', () => {
  const calendar: BusinessCalendar = {
    id: 'cal-1',
    tenantId: 't-1',
    name: 'NY Office',
    timezone: 'America/New_York',
    workDays: [1, 2, 3, 4, 5], // Mon-Fri
    workStartTime: '09:00',
    workEndTime: '17:00',
    is24x7: false
  };

  const holidays: Holiday[] = [
    {
      id: 'h-1',
      tenantId: 't-1',
      calendarId: 'cal-1',
      date: new Date('2026-07-04'), // 4th of July
      name: 'Independence Day',
      isHalfDay: false
    }
  ];

  it('should calculate 0 minutes if task has not started', () => {
    const task = { id: 't-1', status: WoTaskStatus.Assigned } as WoTask;
    expect(SlaEngine.calculateConsumedSlaMinutes(task, calendar, [])).toBe(0);
  });

  it('should calculate business minutes accurately on a normal work day', () => {
    // 10:00 AM NY time to 12:00 PM NY time = 120 minutes
    const startUtc = dayjs.tz('2026-05-01 10:00', 'America/New_York').utc().toDate();
    const endUtc = dayjs.tz('2026-05-01 12:00', 'America/New_York').utc().toDate();

    const task = { 
      id: 't-1', 
      status: WoTaskStatus.InProgress, 
      startedAt: startUtc 
    } as WoTask;

    const consumed = SlaEngine.calculateConsumedSlaMinutes(task, calendar, [], endUtc);
    expect(consumed).toBe(120);
  });

  it('should exclude non-working hours (overnight)', () => {
    // 4:00 PM to 10:00 AM next day (Mon to Tue).
    // Mon 4PM-5PM = 60 mins. Tue 9AM-10AM = 60 mins. Total = 120 mins.
    const startUtc = dayjs.tz('2026-05-04 16:00', 'America/New_York').utc().toDate(); // Monday
    const endUtc = dayjs.tz('2026-05-05 10:00', 'America/New_York').utc().toDate();   // Tuesday

    const task = { 
      id: 't-1', 
      status: WoTaskStatus.InProgress, 
      startedAt: startUtc 
    } as WoTask;

    const consumed = SlaEngine.calculateConsumedSlaMinutes(task, calendar, [], endUtc);
    expect(consumed).toBe(120);
  });

  it('should exclude weekends', () => {
    // Friday 4:00 PM to Monday 10:00 AM.
    // Fri 4PM-5PM = 60 mins. Mon 9AM-10AM = 60 mins. Total = 120 mins.
    const startUtc = dayjs.tz('2026-05-08 16:00', 'America/New_York').utc().toDate(); // Friday
    const endUtc = dayjs.tz('2026-05-11 10:00', 'America/New_York').utc().toDate();   // Monday

    const task = { 
      id: 't-1', 
      status: WoTaskStatus.InProgress, 
      startedAt: startUtc 
    } as WoTask;

    const consumed = SlaEngine.calculateConsumedSlaMinutes(task, calendar, [], endUtc);
    expect(consumed).toBe(120);
  });

  it('should exclude holidays', () => {
    // Friday July 3 4:00 PM to Monday July 6 10:00 AM. But let's say July 4 is Saturday, so Monday July 6 is holiday (observed)? 
    // Let's test July 4th directly falling on a workday. 
    // Wednesday July 3, 2026 to Friday July 5, 2026. July 4 is Thursday.
    // Wed 4PM-5PM = 60 mins. Thu (Holiday) = 0 mins. Fri 9AM-10AM = 60 mins. Total = 120 mins.
    
    const startUtc = dayjs.tz('2026-07-01 16:00', 'America/New_York').utc().toDate(); // Wed
    const endUtc = dayjs.tz('2026-07-03 10:00', 'America/New_York').utc().toDate();   // Fri
    
    // override holiday array to make July 2nd a holiday for testing
    const testHolidays = [{ ...holidays[0], date: new Date('2026-07-02') }];

    const task = { 
      id: 't-1', 
      status: WoTaskStatus.InProgress, 
      startedAt: startUtc 
    } as WoTask;

    const consumed = SlaEngine.calculateConsumedSlaMinutes(task, calendar, testHolidays, endUtc);
    expect(consumed).toBe(120);
  });

  it('should subtract total pause duration', () => {
    // 10:00 AM NY time to 12:00 PM NY time = 120 minutes. But paused for 30 mins previously.
    const startUtc = dayjs.tz('2026-05-01 10:00', 'America/New_York').utc().toDate();
    const endUtc = dayjs.tz('2026-05-01 12:00', 'America/New_York').utc().toDate();

    const task = { 
      id: 't-1', 
      status: WoTaskStatus.InProgress, 
      startedAt: startUtc,
      totalPauseDurationMinutes: 30
    } as WoTask;

    const consumed = SlaEngine.calculateConsumedSlaMinutes(task, calendar, [], endUtc);
    expect(consumed).toBe(90); // 120 - 30
  });

  it('should dynamically subtract current pause business minutes', () => {
    // Start at 10:00 AM. Pause at 11:00 AM. End check at 01:00 PM.
    // 10 to 1 = 180 gross mins.
    // Pause started at 11, so from 11 to 1 is 120 paused business mins.
    // Net should be 60 mins (the hour they worked before pausing).
    const startUtc = dayjs.tz('2026-05-01 10:00', 'America/New_York').utc().toDate();
    const pauseUtc = dayjs.tz('2026-05-01 11:00', 'America/New_York').utc().toDate();
    const endUtc = dayjs.tz('2026-05-01 13:00', 'America/New_York').utc().toDate();

    const task = { 
      id: 't-1', 
      status: WoTaskStatus.Paused, 
      isPaused: true,
      startedAt: startUtc,
      currentPauseStartedAt: pauseUtc,
      totalPauseDurationMinutes: 0
    } as WoTask;

    const consumed = SlaEngine.calculateConsumedSlaMinutes(task, calendar, [], endUtc);
    expect(consumed).toBe(60); 
  });
});
