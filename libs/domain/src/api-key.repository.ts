import { ApiKey } from './interfaces';

export interface ApiKeyRepository {
  create(key: ApiKey): Promise<ApiKey>;
  findByHash(keyHash: string): Promise<ApiKey | null>;
  findByTenant(tenantId: string): Promise<ApiKey[]>;
  findById(tenantId: string, id: string): Promise<ApiKey | null>;
  revoke(tenantId: string, id: string): Promise<void>;
  updateLastUsed(tenantId: string, id: string): Promise<void>;
}
