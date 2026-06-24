import { Site } from './index';

export interface SiteRepository {
  findById(tenantId: string, id: string): Promise<Site | null>;
  findAll(tenantId: string): Promise<Site[]>;
  countActive(tenantId: string): Promise<number>;
  save(site: Site): Promise<Site>;
  findByType(tenantId: string, type: string): Promise<Site[]>;
  softDelete(tenantId: string, id: string): Promise<void>;
}
