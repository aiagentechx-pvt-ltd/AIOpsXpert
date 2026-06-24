import { User, Pool, WorkerSession, UserRole } from './index';

export interface WorkforceRepository {
  findUserById(tenantId: string, id: string): Promise<User | null>;
  listUsersByTenant(tenantId: string): Promise<User[]>;
  countUsersByTenant(tenantId: string): Promise<number>;
  saveUser(user: User): Promise<User>;

  findPoolById(tenantId: string, id: string): Promise<Pool | null>;
  listPoolsByTenant(tenantId: string): Promise<Pool[]>;
  savePool(pool: Pool): Promise<Pool>;

  findWorkerSessionById(tenantId: string, id: string): Promise<WorkerSession | null>;
  findActiveSessionByUser(tenantId: string, userId: string): Promise<WorkerSession | null>;
  listActiveSessions(tenantId: string): Promise<WorkerSession[]>;
  saveWorkerSession(session: WorkerSession): Promise<WorkerSession>;
}
