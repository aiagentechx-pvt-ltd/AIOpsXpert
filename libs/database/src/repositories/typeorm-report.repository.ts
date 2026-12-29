import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual } from 'typeorm';
import { ReportDefinition, ScheduledReport, ReportRepository } from '@aiopsxpert/domain';
import { ReportDefinitionEntity } from '../entities/report-definition.entity';
import { ScheduledReportEntity } from '../entities/scheduled-report.entity';
import { updateKeepingIdentity } from './safe-updates';

@Injectable()
export class TypeOrmReportRepository implements ReportRepository {
  constructor(
    @InjectRepository(ReportDefinitionEntity)
    private readonly definitionRepository: Repository<ReportDefinitionEntity>,
    @InjectRepository(ScheduledReportEntity)
    private readonly scheduleRepository: Repository<ScheduledReportEntity>,
  ) {}

  private mapDefinitionToDomain(entity: ReportDefinitionEntity): ReportDefinition {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      type: entity.type,
      config: entity.config,
      createdBy: entity.createdBy || '',
      isShared: entity.isShared,
      layout: entity.layout,
    };
  }

  private mapScheduleToDomain(entity: ScheduledReportEntity): ScheduledReport {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      reportDefinitionId: entity.reportDefinitionId,
      schedule: entity.schedule,
      recipients: entity.recipients,
      format: entity.format,
      lastSentAt: entity.lastSentAt,
      isActive: entity.isActive,
    };
  }

  async create(report: ReportDefinition): Promise<ReportDefinition> {
    const entity = this.definitionRepository.create(report);
    const saved = await this.definitionRepository.save(entity);
    return this.mapDefinitionToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<ReportDefinition[]> {
    const entities = await this.definitionRepository.find({ where: { tenantId } });
    return entities.map((e) => this.mapDefinitionToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<ReportDefinition | null> {
    const entity = await this.definitionRepository.findOne({ where: { id, tenantId } });
    return entity ? this.mapDefinitionToDomain(entity) : null;
  }

  async findShared(tenantId: string): Promise<ReportDefinition[]> {
    const entities = await this.definitionRepository.find({ where: { tenantId, isShared: true } });
    return entities.map((e) => this.mapDefinitionToDomain(e));
  }

  async update(tenantId: string, id: string, updates: any): Promise<ReportDefinition> {
    await updateKeepingIdentity(this.definitionRepository, { id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Report not found');
    return updated;
  }

  async delete(tenantId: string, id: string): Promise<void> {
    await this.definitionRepository.delete({ id, tenantId });
  }

  async createSchedule(schedule: ScheduledReport): Promise<ScheduledReport> {
    const entity = this.scheduleRepository.create(schedule);
    const saved = await this.scheduleRepository.save(entity);
    return this.mapScheduleToDomain(saved);
  }

  async findSchedulesByReport(tenantId: string, reportDefinitionId: string): Promise<ScheduledReport[]> {
    const entities = await this.scheduleRepository.find({ where: { tenantId, reportDefinitionId } });
    return entities.map((e) => this.mapScheduleToDomain(e));
  }

  async findDueSchedules(): Promise<ScheduledReport[]> {
    // Basic logic: lastSentAt is null or old based on schedule
    // For now, return all active ones for the job to filter
    const entities = await this.scheduleRepository.find({ where: { isActive: true } });
    return entities.map((e) => this.mapScheduleToDomain(e));
  }

  async updateScheduleLastSent(tenantId: string, id: string): Promise<void> {
    await this.scheduleRepository.update({ id, tenantId }, { lastSentAt: new Date() });
  }
}
