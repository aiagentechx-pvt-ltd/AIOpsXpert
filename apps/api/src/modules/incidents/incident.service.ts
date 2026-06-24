import { Inject, Injectable } from '@nestjs/common';
import {
  EntityNotFoundError,
  EVENT_BUS,
  EventBus,
  INCIDENT_REPOSITORY,
  Incident,
  IncidentRepository,
  IncidentStatus,
  TenantContext,
} from '@aiopsxpert/domain';
import {
  acknowledge,
  contain,
  createIncident,
  dispatch,
  resolve as resolveIncident,
  review,
} from '@aiopsxpert/incident-command';
import {
  CreateIncidentDto,
  DispatchIncidentDto,
  ResolveIncidentDto,
  ReviewIncidentDto,
} from '@aiopsxpert/api-contracts';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class IncidentService {
  constructor(
    @Inject(INCIDENT_REPOSITORY)
    private readonly incidentRepository: IncidentRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: EventBus,
    private readonly tenantContext: TenantContext,
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  private get userId(): string {
    return this.tenantContext.userId ?? 'system';
  }

  async create(input: CreateIncidentDto): Promise<Incident> {
    const incident = createIncident({
      id: uuidv4(),
      tenantId: this.tenantId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      affectedAssetIds: input.affectedAssetIds ?? [],
      linkedWorkOrderIds: input.linkedWorkOrderIds ?? [],
      linkedEscalationRuleId: input.linkedEscalationRuleId,
      stakeholderIds: input.stakeholderIds ?? [],
    });

    const saved = await this.incidentRepository.save(incident);
    await this.publishIncidentEvent('IncidentTriggered', saved);
    return saved;
  }

  async list(status?: IncidentStatus): Promise<Incident[]> {
    if (status) {
      return this.incidentRepository.findByStatus(this.tenantId, status);
    }
    return this.incidentRepository.findOpenIncidents(this.tenantId);
  }

  async getById(id: string): Promise<Incident> {
    const incident = await this.incidentRepository.findById(this.tenantId, id);
    if (!incident) {
      throw new EntityNotFoundError('Incident', id);
    }
    return incident;
  }

  async listForAsset(assetId: string): Promise<Incident[]> {
    return this.incidentRepository.findByAsset(this.tenantId, assetId);
  }

  async acknowledge(id: string): Promise<Incident> {
    const incident = await this.getById(id);
    const updated = await this.incidentRepository.save(acknowledge(incident, this.userId));
    await this.publishIncidentEvent('IncidentAcknowledged', updated);
    return updated;
  }

  async dispatch(id: string, input: DispatchIncidentDto): Promise<Incident> {
    const incident = await this.getById(id);
    const updated = await this.incidentRepository.save(dispatch(incident, input.commanderId));
    await this.publishIncidentEvent('IncidentDispatched', updated);
    return updated;
  }

  async contain(id: string): Promise<Incident> {
    const incident = await this.getById(id);
    const updated = await this.incidentRepository.save(contain(incident));
    await this.publishIncidentEvent('IncidentContained', updated);
    return updated;
  }

  async resolve(id: string, input: ResolveIncidentDto): Promise<Incident> {
    const incident = await this.getById(id);
    const updated = await this.incidentRepository.save(resolveIncident(incident, this.userId, input.resolutionSummary));
    await this.publishIncidentEvent('IncidentResolved', updated);
    return updated;
  }

  async review(id: string, input: ReviewIncidentDto): Promise<Incident> {
    const incident = await this.getById(id);
    const updated = await this.incidentRepository.save(review(incident, this.userId, input.postIncidentNotes));
    await this.publishIncidentEvent('IncidentReviewed', updated);
    return updated;
  }

  private async publishIncidentEvent(eventType: string, incident: Incident): Promise<void> {
    await this.eventBus.publish({
      tenantId: this.tenantId,
      eventType,
      sourceSystem: 'mms.incident-command',
      correlationId: this.tenantContext.correlationId,
      requestId: this.tenantContext.requestId,
      traceId: this.tenantContext.traceId,
      eventVersion: '1',
      payload: {
        incidentId: incident.id,
        status: incident.status,
        priority: incident.priority,
        affectedAssetIds: incident.affectedAssetIds,
        linkedWorkOrderIds: incident.linkedWorkOrderIds,
      },
    });
  }
}
