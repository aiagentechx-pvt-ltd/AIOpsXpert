import { Injectable, Inject } from '@nestjs/common';
import {
  AUDIT_LOG_REPOSITORY,
  AuditLogRepository,
  ELECTRONIC_SIGNATURE_REPOSITORY,
  ElectronicSignatureRepository,
  AuditLog,
  ElectronicSignature,
} from '@aiopsxpert/domain';
import { AuditEngine, RecordAuditInput, SignInput, verifyAuditChain, ChainVerifyResult } from '@aiopsxpert/audit';

@Injectable()
export class AppAuditService {
  constructor(
    @Inject(AUDIT_LOG_REPOSITORY) private readonly auditLogRepo: AuditLogRepository,
    @Inject(ELECTRONIC_SIGNATURE_REPOSITORY) private readonly signatureRepo: ElectronicSignatureRepository,
    private readonly pureEngine: AuditEngine,
  ) {}

  async record(input: RecordAuditInput): Promise<AuditLog> {
    // Look up the previous chain head so the new record can extend it.
    let prevHash: string | null = null;
    if (this.auditLogRepo.findLatestForChain) {
      const head = await this.auditLogRepo.findLatestForChain(
        input.context.tenantId,
        input.entityType,
        input.entityId,
      );
      prevHash = head?.hash ?? null;
    }

    const log = this.pureEngine.record({ ...input, prevHash });
    return this.auditLogRepo.save(log);
  }

  async sign(input: SignInput): Promise<ElectronicSignature> {
    const sig = this.pureEngine.sign(input);
    return this.signatureRepo.save(sig);
  }

  async verifyChain(tenantId: string, entityType: string, entityId: string): Promise<ChainVerifyResult> {
    const logs = await this.auditLogRepo.findByEntity(tenantId, entityType, entityId);
    logs.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    return verifyAuditChain(logs);
  }
}
