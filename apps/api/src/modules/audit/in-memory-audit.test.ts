import { AuditLog, AuditLogRepository, ElectronicSignature, ElectronicSignatureRepository } from '@aiopsxpert/domain';

/**
 * Test doubles for AppAuditService. The `.test.ts` name keeps this file out of the API build,
 * and the test runner collects only `*.spec.ts`.
 */
export class InMemoryAuditLogRepository implements AuditLogRepository {
  readonly saved: AuditLog[] = [];

  async save(log: AuditLog): Promise<AuditLog> {
    this.saved.push(log);
    return log;
  }

  async findByEntity(tenantId: string, entityType: string, entityId: string): Promise<AuditLog[]> {
    return this.saved.filter(
      (log) => log.tenantId === tenantId && log.entityType === entityType && log.entityId === entityId
    );
  }

  async findByUser(tenantId: string, userId: string): Promise<AuditLog[]> {
    return this.saved.filter((log) => log.tenantId === tenantId && log.userId === userId);
  }

  async findByTenantPaginated(tenantId: string): Promise<{ items: AuditLog[]; total: number }> {
    const items = this.saved.filter((log) => log.tenantId === tenantId);
    return { items, total: items.length };
  }

  // Like the database repository, AppAuditService.record awaits the chain head before it saves,
  // so a caller that forgets to await record() finds no saved row.
  async findLatestForChain(tenantId: string, entityType: string, entityId: string): Promise<AuditLog | null> {
    const chain = await this.findByEntity(tenantId, entityType, entityId);
    return chain.at(-1) ?? null;
  }
}

export class NoSignatures implements ElectronicSignatureRepository {
  async save(signature: ElectronicSignature): Promise<ElectronicSignature> {
    return signature;
  }

  async findByEntity(): Promise<ElectronicSignature[]> {
    return [];
  }
}
