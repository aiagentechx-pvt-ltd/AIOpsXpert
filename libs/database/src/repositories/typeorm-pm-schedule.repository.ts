import { Repository, LessThanOrEqual, LessThan, Between } from 'typeorm';
import { MaintenanceSchedule, PmScheduleRepository, PmScheduleStatus, IntervalType } from '@aiopsxpert/domain';
import { MaintenanceScheduleEntity } from '../entities/pm-schedule.entity';

export class TypeOrmPmScheduleRepository implements PmScheduleRepository {
  constructor(
    private readonly repository: Repository<MaintenanceScheduleEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<MaintenanceSchedule | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByAssetId(tenantId: string, assetId: string): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findAllActive(tenantId: string): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, isActive: true, isDeleted: false }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async save(schedule: MaintenanceSchedule): Promise<MaintenanceSchedule> {
    const entity = this.mapToEntity(schedule);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.repository.update(
      { tenantId, id },
      { isDeleted: true, deletedAt: new Date(), isActive: false }
    );
  }

  async findDueSchedules(tenantId: string, now: Date): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        isActive: true,
        status: PmScheduleStatus.Active,
        nextDueDate: LessThanOrEqual(now),
        isDeleted: false
      }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findUpcoming(tenantId: string, threshold: Date): Promise<MaintenanceSchedule[]> {
    const now = new Date();
    const entities = await this.repository.find({
      where: {
        tenantId,
        isActive: true,
        status: PmScheduleStatus.Active,
        nextDueDate: Between(now, threshold),
        isDeleted: false
      }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findMissed(tenantId: string, now: Date): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: {
        tenantId,
        isActive: true,
        status: PmScheduleStatus.Active,
        nextDueDate: LessThan(now),
        isDeleted: false
      }
    });
    return entities.map(entity => this.mapToDomain(entity));
  }

  async findBySiteId(tenantId: string, siteId: string): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, siteId, isDeleted: false }
    });
    return entities.map(e => this.mapToDomain(e));
  }

  async findByStatus(tenantId: string, status: PmScheduleStatus): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, status, isDeleted: false }
    });
    return entities.map(e => this.mapToDomain(e));
  }

  async findDueByMeter(tenantId: string, assetId: string, currentValue: number, meterType: IntervalType): Promise<MaintenanceSchedule[]> {
    const entities = await this.repository.find({
      where: { tenantId, assetId, isActive: true, isDeleted: false }
    });
    // Filter in-memory: meter comparison depends on meterType
    return entities
      .map(e => this.mapToDomain(e))
      .filter(s => {
        if (meterType === IntervalType.OdometerKm || meterType === IntervalType.OdometerMiles) {
          return s.nextDueOdometer !== undefined && currentValue >= s.nextDueOdometer;
        }
        if (meterType === IntervalType.RuntimeHours) {
          return s.nextDueRuntimeHours !== undefined && currentValue >= s.nextDueRuntimeHours;
        }
        return false;
      });
  }

  async generateNextCode(tenantId: string, prefix: string): Promise<string> {
    const result = await this.repository
      .createQueryBuilder('ms')
      .select('COUNT(*)', 'count')
      .where('ms.tenant_id = :tenantId', { tenantId })
      .getRawOne();
    const seq = (parseInt(result?.count || '0', 10) + 1);
    return `${prefix}-${new Date().getFullYear()}-${seq.toString().padStart(4, '0')}`;
  }

  async bulkUpdateNextDueDate(updates: Array<{ id: string; nextDueDate: Date }>): Promise<void> {
    for (const u of updates) {
      await this.repository.update(u.id, { nextDueDate: u.nextDueDate });
    }
  }

  private mapToDomain(entity: MaintenanceScheduleEntity): MaintenanceSchedule {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      code: entity.code,
      name: entity.name,
      description: entity.description,
      category: entity.category,
      assetId: entity.assetId,
      assetIds: entity.assetIds,
      siteId: entity.siteId,
      checklistTemplateId: entity.checklistTemplateId,
      procedureId: entity.procedureId,
      intervalType: entity.intervalType,
      intervalValue: entity.intervalValue,
      rrule: entity.rrule,
      timezone: entity.timezone,
      lastExecutedDate: entity.lastExecutedDate,
      lastExecutedOdometer: entity.lastExecutedOdometer,
      lastExecutedRuntimeHours: entity.lastExecutedRuntimeHours,
      nextDueDate: entity.nextDueDate,
      nextDueOdometer: entity.nextDueOdometer,
      nextDueRuntimeHours: entity.nextDueRuntimeHours,
      dualTriggerMode: entity.dualTriggerMode,
      estimatedDurationMinutes: entity.estimatedDurationMinutes,
      requiredManpower: entity.requiredManpower,
      assignedPoolId: entity.assignedPoolId,
      assignedVendorId: entity.assignedVendorId,
      skillIds: entity.skillIds,
      requiredParts: entity.requiredParts,
      requiresLoto: entity.requiresLoto,
      requiresPermit: entity.requiresPermit,
      safetyInstructions: entity.safetyInstructions,
      status: entity.status,
      priorityOverride: entity.priorityOverride,
      autoCreateWorkOrder: entity.autoCreateWorkOrder,
      riskClassification: entity.riskClassification,
      departmentTag: entity.departmentTag,
      attachmentUrls: entity.attachmentUrls,
      revisionHistory: entity.revisionHistory,
      isActive: entity.isActive,
      version: (entity as any).version
    };
  }

  private mapToEntity(domain: MaintenanceSchedule): Partial<MaintenanceScheduleEntity> {
    return {
      id: domain.id,
      tenantId: domain.tenantId,
      code: domain.code,
      name: domain.name,
      description: domain.description,
      category: domain.category,
      assetId: domain.assetId,
      assetIds: domain.assetIds,
      siteId: domain.siteId,
      checklistTemplateId: domain.checklistTemplateId,
      procedureId: domain.procedureId,
      intervalType: domain.intervalType,
      intervalValue: domain.intervalValue,
      rrule: domain.rrule,
      timezone: domain.timezone,
      lastExecutedDate: domain.lastExecutedDate,
      lastExecutedOdometer: domain.lastExecutedOdometer,
      lastExecutedRuntimeHours: domain.lastExecutedRuntimeHours,
      nextDueDate: domain.nextDueDate,
      nextDueOdometer: domain.nextDueOdometer,
      nextDueRuntimeHours: domain.nextDueRuntimeHours,
      dualTriggerMode: domain.dualTriggerMode,
      estimatedDurationMinutes: domain.estimatedDurationMinutes,
      requiredManpower: domain.requiredManpower,
      assignedPoolId: domain.assignedPoolId,
      assignedVendorId: domain.assignedVendorId,
      skillIds: domain.skillIds,
      requiredParts: domain.requiredParts,
      requiresLoto: domain.requiresLoto,
      requiresPermit: domain.requiresPermit,
      safetyInstructions: domain.safetyInstructions,
      status: domain.status,
      priorityOverride: domain.priorityOverride,
      autoCreateWorkOrder: domain.autoCreateWorkOrder,
      riskClassification: domain.riskClassification,
      departmentTag: domain.departmentTag,
      attachmentUrls: domain.attachmentUrls,
      revisionHistory: domain.revisionHistory,
      isActive: domain.isActive
    };
  }
}
