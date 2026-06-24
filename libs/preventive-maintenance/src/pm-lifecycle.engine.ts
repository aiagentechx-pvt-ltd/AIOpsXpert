import { MaintenanceSchedule, PmScheduleStatus, PmRevision } from '@aiopsxpert/domain';

export class PmLifecycleEngine {
  private static transitions: Record<string, string[]> = {
    [PmScheduleStatus.Draft]: [PmScheduleStatus.Active],
    [PmScheduleStatus.Active]: [PmScheduleStatus.Inactive, PmScheduleStatus.Archived],
    [PmScheduleStatus.Inactive]: [PmScheduleStatus.Active, PmScheduleStatus.Archived],
    [PmScheduleStatus.Archived]: []
  };

  canTransition(from: PmScheduleStatus, to: PmScheduleStatus): boolean {
    return PmLifecycleEngine.transitions[from]?.includes(to) ?? false;
  }

  transition(schedule: MaintenanceSchedule, to: PmScheduleStatus, userId: string, reason?: string): MaintenanceSchedule {
    if (!this.canTransition(schedule.status, to)) {
      throw new Error(`Cannot transition from ${schedule.status} to ${to}`);
    }
    const revision: PmRevision = {
      version: (schedule.version || 1) + 1,
      changedBy: userId,
      changedAt: new Date(),
      changeDescription: reason || `Status changed to ${to}`
    };
    return {
      ...schedule,
      status: to,
      isActive: to === PmScheduleStatus.Active,
      version: revision.version,
      revisionHistory: [...(schedule.revisionHistory || []), revision]
    };
  }
}
