import { Incident, IncidentStatus } from './interfaces';

export interface IncidentRepository {
  save(incident: Incident): Promise<Incident>;
  findById(tenantId: string, id: string): Promise<Incident | null>;
  findOpenIncidents(tenantId: string): Promise<Incident[]>;
  findByStatus(tenantId: string, status: IncidentStatus): Promise<Incident[]>;
  findByAsset(tenantId: string, assetId: string): Promise<Incident[]>;
  update(tenantId: string, id: string, updates: Partial<Omit<Incident, 'id' | 'tenantId'>>): Promise<Incident>;
}
