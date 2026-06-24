import { AuditLog, ElectronicSignature } from './interfaces';

export const AUDIT_LOG_REPOSITORY = 'AUDIT_LOG_REPOSITORY';
export const ELECTRONIC_SIGNATURE_REPOSITORY = 'ELECTRONIC_SIGNATURE_REPOSITORY';

export interface AuditLogRepository {
  save(log: AuditLog): Promise<AuditLog>;
  findByEntity(tenantId: string, entityType: string, entityId: string): Promise<AuditLog[]>;
  findByUser(tenantId: string, userId: string, from?: Date, to?: Date): Promise<AuditLog[]>;
  findByTenantPaginated(tenantId: string, skip: number, take: number, filters?: any): Promise<{ items: AuditLog[], total: number }>;
  /** Latest log in the hash-chain for this (tenant, entityType, entityId) scope, or null on a fresh chain. */
  findLatestForChain?(tenantId: string, entityType: string, entityId: string): Promise<AuditLog | null>;
}

export interface ElectronicSignatureRepository {
  save(signature: ElectronicSignature): Promise<ElectronicSignature>;
  findByEntity(tenantId: string, entityType: string, entityId: string): Promise<ElectronicSignature[]>;
}
