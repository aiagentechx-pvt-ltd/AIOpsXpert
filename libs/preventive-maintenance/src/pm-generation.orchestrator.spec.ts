import { describe, expect, it, vi } from 'vitest';
import { validate as isUuid } from 'uuid';
import {
  IntervalType,
  MaintenanceSchedule,
  PmExecutionLogRepository,
  PmScheduleRepository,
  SparePartRepository,
  TenantConfigRepository,
  UnitOfWork,
  WorkOrderRepository
} from '@aiopsxpert/domain';
import { PmGenerationOrchestrator, PmRecoveryEngine, PmScheduleEngine, RecurrenceEngine } from './index';

const NOW = new Date('2026-05-31T10:00:00Z');

describe('PmGenerationOrchestrator', () => {
  it('#141 TC2 PM rows stored in uuid columns get uuid ids: execution log of a missed PM that is skipped', async () => {
    const overdueByMoreThanTwoIntervals = {
      id: 'schedule_1',
      intervalType: IntervalType.Days,
      intervalValue: 7,
      rrule: 'FREQ=WEEKLY;BYDAY=MO',
      nextDueDate: new Date('2026-05-10T10:00:00Z')
    } as MaintenanceSchedule;
    const saveLog = vi.fn();
    const recurrenceEngine = new RecurrenceEngine();
    const orchestrator = new PmGenerationOrchestrator(
      new PmScheduleEngine(recurrenceEngine),
      { findMissed: async () => [overdueByMoreThanTwoIntervals], save: vi.fn() } as unknown as PmScheduleRepository,
      { save: saveLog } as unknown as PmExecutionLogRepository,
      {} as WorkOrderRepository,
      { findByTenantId: async () => null } as unknown as TenantConfigRepository,
      {} as SparePartRepository,
      new PmRecoveryEngine(),
      recurrenceEngine,
      { runInTransaction: (work: () => Promise<void>) => work() } as unknown as UnitOfWork,
      { publish: vi.fn() }
    );

    await orchestrator.recoverMissedExecutions('tenant_a', NOW);

    const [savedLog] = saveLog.mock.calls[0];
    expect(savedLog.status).toBe('skipped');
    expect(isUuid(savedLog.id)).toBe(true);
  });
});
