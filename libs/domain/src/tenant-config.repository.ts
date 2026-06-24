import { TenantConfig } from './interfaces';

export interface TenantConfigRepository {
  findAll(): Promise<TenantConfig[]>;
  findByTenantId(tenantId: string): Promise<TenantConfig | null>;
  save(config: TenantConfig): Promise<TenantConfig>;
}
