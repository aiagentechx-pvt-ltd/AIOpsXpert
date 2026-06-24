import { Inject, Injectable } from '@nestjs/common';
import {
  EHS_INCIDENT_REPORT_REPOSITORY,
  EhsIncidentReport,
  EhsIncidentReportRepository,
  EhsIncidentSeverity,
  EhsIncidentStatus,
  EntityNotFoundError,
  EVENT_BUS,
  EventBus,
  JOB_SAFETY_ANALYSIS_REPOSITORY,
  JsaStatus,
  JobSafetyAnalysis,
  JobSafetyAnalysisRepository,
  NEAR_MISS_REPORT_REPOSITORY,
  NearMissReport,
  NearMissReportRepository,
  SAFETY_CHECKLIST_REPOSITORY,
  SafetyChecklist,
  SafetyChecklistRepository,
  SafetyChecklistStatus,
  TenantContext,
} from '@aiopsxpert/domain';
import {
  CompleteChecklistItemDto,
  CreateEhsIncidentReportDto,
  CreateJobSafetyAnalysisDto,
  CreateNearMissReportDto,
  CreateSafetyChecklistDto,
  UpdateEhsIncidentReportDto,
  UpdateJsaStatusDto,
  UpdateSafetyChecklistStatusDto,
} from '@aiopsxpert/api-contracts';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class EhsService {
  constructor(
    @Inject(EHS_INCIDENT_REPORT_REPOSITORY)
    private readonly incidentRepo: EhsIncidentReportRepository,
    @Inject(NEAR_MISS_REPORT_REPOSITORY)
    private readonly nearMissRepo: NearMissReportRepository,
    @Inject(JOB_SAFETY_ANALYSIS_REPOSITORY)
    private readonly jsaRepo: JobSafetyAnalysisRepository,
    @Inject(SAFETY_CHECKLIST_REPOSITORY)
    private readonly checklistRepo: SafetyChecklistRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId() { return this.tenantContext.tenantId; }
  private get userId() { return this.tenantContext.userId ?? 'system'; }

  // ─── Incident Reports ────────────────────────────────────────────────────

  async createIncidentReport(dto: CreateEhsIncidentReportDto): Promise<EhsIncidentReport> {
    const report = await this.incidentRepo.save({
      id: uuidv4(),
      tenantId: this.tenantId,
      title: dto.title,
      description: dto.description,
      severity: dto.severity,
      status: EhsIncidentStatus.Reported,
      incidentAt: new Date(dto.incidentAt),
      locationSiteId: dto.locationSiteId,
      locationDescription: dto.locationDescription,
      latitude: dto.latitude,
      longitude: dto.longitude,
      involvedPersonIds: dto.involvedPersonIds ?? [],
      affectedAssetIds: dto.affectedAssetIds ?? [],
      linkedWorkOrderId: dto.linkedWorkOrderId,
      photoUrls: dto.photoUrls ?? [],
      factoryActSection: dto.factoryActSection,
      reportedById: this.userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await this.eventBus.publish({
      tenantId: this.tenantId,
      eventType: 'EhsIncidentReported',
      sourceSystem: 'mms.ehs',
      correlationId: this.tenantContext.correlationId,
      requestId: this.tenantContext.requestId,
      traceId: this.tenantContext.traceId,
      eventVersion: '1',
      payload: { incidentId: report.id, severity: report.severity, linkedWorkOrderId: report.linkedWorkOrderId ?? null },
    });

    return report;
  }

  async listIncidentReports(status?: EhsIncidentStatus): Promise<EhsIncidentReport[]> {
    if (status) return this.incidentRepo.findByStatus(this.tenantId, status);
    return this.incidentRepo.findByTenant(this.tenantId);
  }

  async getIncidentReport(id: string): Promise<EhsIncidentReport> {
    const report = await this.incidentRepo.findById(this.tenantId, id);
    if (!report) throw new EntityNotFoundError('EhsIncidentReport', id);
    return report;
  }

  async updateIncidentReport(id: string, dto: UpdateEhsIncidentReportDto): Promise<EhsIncidentReport> {
    const existing = await this.getIncidentReport(id);
    const updates: Partial<EhsIncidentReport> = { ...dto };

    if (dto.status === EhsIncidentStatus.Closed) {
      updates.closedById = this.userId;
      updates.closedAt = new Date();
    }
    if (dto.investigatedById) {
      updates.investigatedById = dto.investigatedById;
    }

    return this.incidentRepo.save({ ...existing, ...updates, updatedAt: new Date() });
  }

  async getIncidentSummary(from: Date, to: Date): Promise<Record<EhsIncidentSeverity, number>> {
    return this.incidentRepo.countBySeverity(this.tenantId, from, to);
  }

  // ─── Near-Miss Reports ───────────────────────────────────────────────────

  async createNearMissReport(dto: CreateNearMissReportDto): Promise<NearMissReport> {
    const report = await this.nearMissRepo.save({
      id: uuidv4(),
      tenantId: this.tenantId,
      description: dto.description,
      category: dto.category,
      incidentAt: new Date(dto.incidentAt),
      locationSiteId: dto.locationSiteId,
      locationDescription: dto.locationDescription,
      latitude: dto.latitude,
      longitude: dto.longitude,
      affectedAssetIds: dto.affectedAssetIds ?? [],
      photoUrls: dto.photoUrls ?? [],
      immediateAction: dto.immediateAction,
      reportedById: this.userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await this.eventBus.publish({
      tenantId: this.tenantId,
      eventType: 'NearMissReported',
      sourceSystem: 'mms.ehs',
      correlationId: this.tenantContext.correlationId,
      requestId: this.tenantContext.requestId,
      traceId: this.tenantContext.traceId,
      eventVersion: '1',
      payload: { nearMissId: report.id, category: report.category },
    });

    return report;
  }

  async listNearMissReports(): Promise<NearMissReport[]> {
    return this.nearMissRepo.findByTenant(this.tenantId);
  }

  async getNearMissReport(id: string): Promise<NearMissReport> {
    const report = await this.nearMissRepo.findById(this.tenantId, id);
    if (!report) throw new EntityNotFoundError('NearMissReport', id);
    return report;
  }

  async countNearMissesForMonth(year: number, month: number): Promise<number> {
    return this.nearMissRepo.countByMonth(this.tenantId, year, month);
  }

  // ─── Job Safety Analyses ─────────────────────────────────────────────────

  async createJsa(dto: CreateJobSafetyAnalysisDto): Promise<JobSafetyAnalysis> {
    const hazards = (dto.hazards ?? []).map((h, i) => ({
      id: uuidv4(),
      sequenceOrder: i + 1,
      jobStep: h.jobStep,
      potentialHazard: h.potentialHazard,
      riskLevel: h.riskLevel,
      controlMeasure: h.controlMeasure,
      responsiblePersonId: h.responsiblePersonId,
    }));

    return this.jsaRepo.save({
      id: uuidv4(),
      tenantId: this.tenantId,
      title: dto.title,
      workDescription: dto.workDescription,
      status: JsaStatus.Draft,
      linkedWorkOrderId: dto.linkedWorkOrderId,
      linkedAssetId: dto.linkedAssetId,
      requiredPpe: dto.requiredPpe ?? [],
      hazards,
      createdById: this.userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async listJsas(): Promise<JobSafetyAnalysis[]> {
    return this.jsaRepo.findByTenant(this.tenantId);
  }

  async getJsa(id: string): Promise<JobSafetyAnalysis> {
    const jsa = await this.jsaRepo.findById(this.tenantId, id);
    if (!jsa) throw new EntityNotFoundError('JobSafetyAnalysis', id);
    return jsa;
  }

  async updateJsaStatus(id: string, dto: UpdateJsaStatusDto): Promise<JobSafetyAnalysis> {
    const jsa = await this.getJsa(id);
    const updates: Partial<JobSafetyAnalysis> = { status: dto.status, updatedAt: new Date() };

    if (dto.status === JsaStatus.Approved) {
      updates.approvedById = this.userId;
      updates.approvedAt = new Date();
    } else if (dto.status === JsaStatus.Completed) {
      updates.completedAt = new Date();
    }

    return this.jsaRepo.save({ ...jsa, ...updates });
  }

  async getJsasForWorkOrder(workOrderId: string): Promise<JobSafetyAnalysis[]> {
    return this.jsaRepo.findByWorkOrder(this.tenantId, workOrderId);
  }

  // ─── Safety Checklists ───────────────────────────────────────────────────

  async createChecklist(dto: CreateSafetyChecklistDto): Promise<SafetyChecklist> {
    const items = (dto.items ?? []).map(item => ({
      id: uuidv4(),
      question: item.question,
      photoUrls: item.photoUrls ?? [],
    }));

    return this.checklistRepo.save({
      id: uuidv4(),
      tenantId: this.tenantId,
      title: dto.title,
      status: SafetyChecklistStatus.Pending,
      siteId: dto.siteId,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      assignedToId: dto.assignedToId,
      items,
      linkedTemplateId: dto.linkedTemplateId,
      factoryActSection: dto.factoryActSection,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  async listChecklists(status?: SafetyChecklistStatus): Promise<SafetyChecklist[]> {
    if (status) return this.checklistRepo.findByStatus(this.tenantId, status);
    return this.checklistRepo.findByTenant(this.tenantId);
  }

  async getChecklist(id: string): Promise<SafetyChecklist> {
    const checklist = await this.checklistRepo.findById(this.tenantId, id);
    if (!checklist) throw new EntityNotFoundError('SafetyChecklist', id);
    return checklist;
  }

  async completeChecklistItem(checklistId: string, dto: CompleteChecklistItemDto): Promise<SafetyChecklist> {
    const checklist = await this.getChecklist(checklistId);
    const items = checklist.items.map(item =>
      item.id === dto.itemId
        ? { ...item, answer: dto.answer, notes: dto.notes, photoUrls: dto.photoUrls ?? item.photoUrls, isCompliant: dto.answer === 'yes' || dto.answer === 'na' }
        : item,
    );

    const allAnswered = items.every(i => i.answer !== undefined);
    const status = allAnswered ? SafetyChecklistStatus.Completed : SafetyChecklistStatus.InProgress;

    return this.checklistRepo.save({
      ...checklist,
      items,
      status,
      completedAt: allAnswered ? new Date() : checklist.completedAt,
      updatedAt: new Date(),
    });
  }

  async updateChecklistStatus(id: string, dto: UpdateSafetyChecklistStatusDto): Promise<SafetyChecklist> {
    const checklist = await this.getChecklist(id);
    return this.checklistRepo.save({ ...checklist, status: dto.status, updatedAt: new Date() });
  }

  async listOverdueChecklists(): Promise<SafetyChecklist[]> {
    return this.checklistRepo.findOverdue(this.tenantId);
  }

  // ─── Compliance Report ───────────────────────────────────────────────────

  /** Monthly Factory Act safety summary — called by the scheduler or on-demand. */
  async generateMonthlySafetySummary(year: number, month: number): Promise<{
    year: number;
    month: number;
    incidentCount: number;
    nearMissCount: number;
    incidentsBySeverity: Record<EhsIncidentSeverity, number>;
    openChecklists: number;
    jsasPendingApproval: number;
  }> {
    const from = new Date(year, month - 1, 1);
    const to = new Date(year, month, 0, 23, 59, 59, 999);

    const [incidents, nearMissCount, incidentsBySeverity, pendingChecklists, jsasPending] = await Promise.all([
      this.incidentRepo.findByDateRange(this.tenantId, from, to),
      this.nearMissRepo.countByMonth(this.tenantId, year, month),
      this.incidentRepo.countBySeverity(this.tenantId, from, to),
      this.checklistRepo.findByStatus(this.tenantId, SafetyChecklistStatus.Pending),
      this.jsaRepo.findByStatus(this.tenantId, JsaStatus.Draft),
    ]);

    return {
      year,
      month,
      incidentCount: incidents.length,
      nearMissCount,
      incidentsBySeverity,
      openChecklists: pendingChecklists.length,
      jsasPendingApproval: jsasPending.length,
    };
  }
}
