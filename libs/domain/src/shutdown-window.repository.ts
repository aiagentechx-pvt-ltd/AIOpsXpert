import { ShutdownWindow } from './interfaces';

export interface ShutdownWindowRepository {
  save(window: ShutdownWindow): Promise<ShutdownWindow>;
  findById(tenantId: string, id: string): Promise<ShutdownWindow | null>;
  findAll(tenantId: string): Promise<ShutdownWindow[]>;
  findActiveBySite(tenantId: string, siteId: string, now: Date): Promise<ShutdownWindow[]>;
  delete(tenantId: string, id: string): Promise<void>;
}
