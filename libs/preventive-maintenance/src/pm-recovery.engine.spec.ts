import { describe, it, expect } from 'vitest';
import { PmRecoveryEngine } from './pm-recovery.engine';
import { MaintenanceSchedule, IntervalType } from '@aiopsxpert/domain';
import dayjs from 'dayjs';

describe('PmRecoveryEngine', () => {
  const engine = new PmRecoveryEngine();
  const now = new Date('2026-05-10T10:00:00Z');

  it('should skip missed PM if overdue by more than 2x interval', () => {
    const schedule = {
      intervalType: IntervalType.Days,
      intervalValue: 7
    } as MaintenanceSchedule;
    
    const missedDate = dayjs(now).subtract(15, 'day').toDate();
    const action = engine.resolveRecoveryAction(schedule, missedDate, now);
    
    expect(action).toBe('skip');
  });

  it('should generate missed PM if overdue by less than 2x interval', () => {
    const schedule = {
      intervalType: IntervalType.Days,
      intervalValue: 7
    } as MaintenanceSchedule;
    
    const missedDate = dayjs(now).subtract(10, 'day').toDate();
    const action = engine.resolveRecoveryAction(schedule, missedDate, now);
    
    expect(action).toBe('generate');
  });

  it('should not skip non-day-based intervals (e.g. meter)', () => {
    const schedule = {
      intervalType: IntervalType.OdometerKm,
      intervalValue: 5000
    } as MaintenanceSchedule;
    
    const missedDate = dayjs(now).subtract(30, 'day').toDate();
    const action = engine.resolveRecoveryAction(schedule, missedDate, now);
    
    expect(action).toBe('generate');
  });
});
