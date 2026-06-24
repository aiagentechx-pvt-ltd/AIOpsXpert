import { Injectable, Inject } from '@nestjs/common';
import {
  AUDIT_LOG_REPOSITORY,
  AuditLogRepository,
  ELECTRONIC_SIGNATURE_REPOSITORY,
  ElectronicSignatureRepository,
  ElectronicSignature,
} from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

@Injectable()
export class AuditQueryService {
  constructor(
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLogRepo: AuditLogRepository,
    @Inject(ELECTRONIC_SIGNATURE_REPOSITORY) private readonly signatureRepo: ElectronicSignatureRepository,
  ) {}

  getLogs(tenantId: string, skip: number, take: number, filters: { entityType?: string; userId?: string }) {
    return this.auditLogRepo.findByTenantPaginated(tenantId, skip, take, filters);
  }

  getEntityLogs(tenantId: string, entityType: string, entityId: string) {
    return this.auditLogRepo.findByEntity(tenantId, entityType, entityId);
  }

  recordSignature(tenantId: string, body: any): Promise<ElectronicSignature> {
    const signature: ElectronicSignature = {
      id: createId('sig'),
      tenantId,
      userId: body.userId,
      entityType: body.entityType,
      entityId: body.entityId,
      reason: body.reason,
      signatureHash: body.signatureHash || 'pending_hash',
      signedAt: new Date(),
      ipAddress: body.ipAddress || '0.0.0.0',
    };
    return this.signatureRepo.save(signature);
  }

  getEntitySignatures(tenantId: string, entityType: string, entityId: string) {
    return this.signatureRepo.findByEntity(tenantId, entityType, entityId);
  }
}
