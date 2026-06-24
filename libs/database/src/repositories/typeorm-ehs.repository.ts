
import { Between, Repository } from 'typeorm';
import {
  EhsIncidentReport,
  EhsIncidentReportRepository,
  EhsIncidentSeverity,
  EhsIncidentStatus,
  JsaStatus,
  JobSafetyAnalysis,
  JobSafetyAnalysisRepository,
  NearMissCategory,
  NearMissReport,
  NearMissReportRepository,
  SafetyChecklist,
  SafetyChecklistRepository,
  SafetyChecklistStatus,
} from '@aiopsxpert/domain';
import { EhsIncidentReportEntity } from '../entities/ehs-incident-report.entity';
import { NearMissReportEntity } from '../entities/near-miss-report.entity';
import { JobSafetyAnalysisEntity } from '../entities/job-safety-analysis.entity';
import { SafetyChecklistEntity } from '../entities/safety-checklist.entity';

// ─── EHS Incident Report ─────────────────────────────────────────────────────

export class TypeOrmEhsIncidentReportRepository implements EhsIncidentReportRepository {
  constructor(
    private readonly repo: Repository<EhsIncidentReportEntity>,
  ) {}

  private toDomain(e: EhsIncidentReportEntity): EhsIncidentReport {
    return {
      id: e.id,
      tenantId: e.tenantId,
      title: e.title,
      description: e.description,
      severity: e.severity,
      status: e.status,
      incidentAt: e.incidentAt,
      locationSiteId: e.locationSiteId,
      locationDescription: e.locationDescription,
      latitude: e.latitude,
      longitude: e.longitude,
      involvedPersonIds: e.involvedPersonIds,
      affectedAssetIds: e.affectedAssetIds,
      linkedWorkOrderId: e.linkedWorkOrderId,
      photoUrls: e.photoUrls,
      rootCause: e.rootCause,
      correctiveActions: e.correctiveActions,
      reportedById: e.reportedById,
      investigatedById: e.investigatedById,
      closedById: e.closedById,
      closedAt: e.closedAt,
      factoryActSection: e.factoryActSection,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async save(report: EhsIncidentReport): Promise<EhsIncidentReport> {
    const entity = this.repo.create(report);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<EhsIncidentReport | null> {
    const e = await this.repo.findOne({ where: { id, tenantId } });
    return e ? this.toDomain(e) : null;
  }

  async findByTenant(tenantId: string): Promise<EhsIncidentReport[]> {
    const entities = await this.repo.find({ where: { tenantId }, order: { incidentAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findByStatus(tenantId: string, status: EhsIncidentStatus): Promise<EhsIncidentReport[]> {
    const entities = await this.repo.find({ where: { tenantId, status }, order: { incidentAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findBySite(tenantId: string, siteId: string): Promise<EhsIncidentReport[]> {
    const entities = await this.repo.find({ where: { tenantId, locationSiteId: siteId }, order: { incidentAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findByDateRange(tenantId: string, from: Date, to: Date): Promise<EhsIncidentReport[]> {
    const entities = await this.repo.find({
      where: { tenantId, incidentAt: Between(from, to) },
      order: { incidentAt: 'DESC' },
    });
    return entities.map(e => this.toDomain(e));
  }

  async countBySeverity(tenantId: string, from: Date, to: Date): Promise<Record<EhsIncidentSeverity, number>> {
    const rows = await this.repo
      .createQueryBuilder('r')
      .select('r.severity', 'severity')
      .addSelect('COUNT(*)', 'count')
      .where('r.tenant_id = :tenantId', { tenantId })
      .andWhere('r.incident_at BETWEEN :from AND :to', { from, to })
      .groupBy('r.severity')
      .getRawMany();

    const result = Object.values(EhsIncidentSeverity).reduce(
      (acc, s) => ({ ...acc, [s]: 0 }),
      {} as Record<EhsIncidentSeverity, number>,
    );
    for (const row of rows) {
      result[row.severity as EhsIncidentSeverity] = parseInt(row.count, 10);
    }
    return result;
  }
}

// ─── Near-Miss Report ────────────────────────────────────────────────────────

export class TypeOrmNearMissReportRepository implements NearMissReportRepository {
  constructor(
    private readonly repo: Repository<NearMissReportEntity>,
  ) {}

  private toDomain(e: NearMissReportEntity): NearMissReport {
    return {
      id: e.id,
      tenantId: e.tenantId,
      description: e.description,
      category: e.category,
      incidentAt: e.incidentAt,
      locationSiteId: e.locationSiteId,
      locationDescription: e.locationDescription,
      latitude: e.latitude,
      longitude: e.longitude,
      affectedAssetIds: e.affectedAssetIds,
      photoUrls: e.photoUrls,
      immediateAction: e.immediateAction,
      reportedById: e.reportedById,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async save(report: NearMissReport): Promise<NearMissReport> {
    const entity = this.repo.create(report);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<NearMissReport | null> {
    const e = await this.repo.findOne({ where: { id, tenantId } });
    return e ? this.toDomain(e) : null;
  }

  async findByTenant(tenantId: string): Promise<NearMissReport[]> {
    const entities = await this.repo.find({ where: { tenantId }, order: { incidentAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findBySite(tenantId: string, siteId: string): Promise<NearMissReport[]> {
    const entities = await this.repo.find({ where: { tenantId, locationSiteId: siteId }, order: { incidentAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findByDateRange(tenantId: string, from: Date, to: Date): Promise<NearMissReport[]> {
    const entities = await this.repo.find({
      where: { tenantId, incidentAt: Between(from, to) },
      order: { incidentAt: 'DESC' },
    });
    return entities.map(e => this.toDomain(e));
  }

  async countByMonth(tenantId: string, year: number, month: number): Promise<number> {
    const from = new Date(year, month - 1, 1);
    const to = new Date(year, month, 0, 23, 59, 59, 999);
    return this.repo.count({ where: { tenantId, incidentAt: Between(from, to) } });
  }
}

// ─── Job Safety Analysis ─────────────────────────────────────────────────────

export class TypeOrmJobSafetyAnalysisRepository implements JobSafetyAnalysisRepository {
  constructor(
    private readonly repo: Repository<JobSafetyAnalysisEntity>,
  ) {}

  private toDomain(e: JobSafetyAnalysisEntity): JobSafetyAnalysis {
    return {
      id: e.id,
      tenantId: e.tenantId,
      title: e.title,
      workDescription: e.workDescription,
      status: e.status,
      linkedWorkOrderId: e.linkedWorkOrderId,
      linkedAssetId: e.linkedAssetId,
      requiredPpe: e.requiredPpe,
      hazards: e.hazards,
      approvedById: e.approvedById,
      approvedAt: e.approvedAt,
      completedAt: e.completedAt,
      createdById: e.createdById,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async save(jsa: JobSafetyAnalysis): Promise<JobSafetyAnalysis> {
    const entity = this.repo.create(jsa);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<JobSafetyAnalysis | null> {
    const e = await this.repo.findOne({ where: { id, tenantId } });
    return e ? this.toDomain(e) : null;
  }

  async findByTenant(tenantId: string): Promise<JobSafetyAnalysis[]> {
    const entities = await this.repo.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findByWorkOrder(tenantId: string, workOrderId: string): Promise<JobSafetyAnalysis[]> {
    const entities = await this.repo.find({ where: { tenantId, linkedWorkOrderId: workOrderId } });
    return entities.map(e => this.toDomain(e));
  }

  async findByAsset(tenantId: string, assetId: string): Promise<JobSafetyAnalysis[]> {
    const entities = await this.repo.find({ where: { tenantId, linkedAssetId: assetId }, order: { createdAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findByStatus(tenantId: string, status: JsaStatus): Promise<JobSafetyAnalysis[]> {
    const entities = await this.repo.find({ where: { tenantId, status }, order: { createdAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }
}

// ─── Safety Checklist ────────────────────────────────────────────────────────

export class TypeOrmSafetyChecklistRepository implements SafetyChecklistRepository {
  constructor(
    private readonly repo: Repository<SafetyChecklistEntity>,
  ) {}

  private toDomain(e: SafetyChecklistEntity): SafetyChecklist {
    return {
      id: e.id,
      tenantId: e.tenantId,
      title: e.title,
      status: e.status,
      siteId: e.siteId,
      scheduledAt: e.scheduledAt,
      completedAt: e.completedAt,
      assignedToId: e.assignedToId,
      items: e.items,
      linkedTemplateId: e.linkedTemplateId,
      factoryActSection: e.factoryActSection,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    };
  }

  async save(checklist: SafetyChecklist): Promise<SafetyChecklist> {
    const entity = this.repo.create(checklist);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async findById(tenantId: string, id: string): Promise<SafetyChecklist | null> {
    const e = await this.repo.findOne({ where: { id, tenantId } });
    return e ? this.toDomain(e) : null;
  }

  async findByTenant(tenantId: string): Promise<SafetyChecklist[]> {
    const entities = await this.repo.find({ where: { tenantId }, order: { scheduledAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findBySite(tenantId: string, siteId: string): Promise<SafetyChecklist[]> {
    const entities = await this.repo.find({ where: { tenantId, siteId }, order: { scheduledAt: 'DESC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findByStatus(tenantId: string, status: SafetyChecklistStatus): Promise<SafetyChecklist[]> {
    const entities = await this.repo.find({ where: { tenantId, status }, order: { scheduledAt: 'ASC' } });
    return entities.map(e => this.toDomain(e));
  }

  async findOverdue(tenantId: string): Promise<SafetyChecklist[]> {
    const now = new Date();
    const entities = await this.repo
      .createQueryBuilder('c')
      .where('c.tenant_id = :tenantId', { tenantId })
      .andWhere('c.status IN (:...statuses)', { statuses: [SafetyChecklistStatus.Pending, SafetyChecklistStatus.InProgress] })
      .andWhere('c.scheduled_at < :now', { now })
      .orderBy('c.scheduled_at', 'ASC')
      .getMany();
    return entities.map(e => this.toDomain(e));
  }
}
