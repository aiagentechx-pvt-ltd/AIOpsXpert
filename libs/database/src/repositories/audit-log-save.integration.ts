import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
// The audit engine is imported only by this test, to build a row the way AppAuditService does.
// The dependency rule keeps it out of libs/database itself.
import { AuditEngine, auditContent, computeAuditHash } from '@aiopsxpert/audit';
import { AppDataSource } from '../data-source';
import { TypeOrmAuditLogRepository } from './typeorm-audit-log.repository';
import { AuditLogEntity } from '../entities/compliance.entity';

describe('Audit log save (engine-built rows)', () => {
  // tenantId is a `uuid` column, so it must be a real UUID.
  const TENANT = uuidv4();
  const REASON_ID = uuidv4();

  let auditLogRepo: TypeOrmAuditLogRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    auditLogRepo = new TypeOrmAuditLogRepository(AppDataSource.getRepository(AuditLogEntity));
  });

  afterAll(async () => {
    await AppDataSource.getRepository(AuditLogEntity).delete({ tenantId: TENANT });
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  it('#153 TC2 an audit row built by the engine is saved', async () => {
    const engine = new AuditEngine();
    const built = engine.record({
      entityType: 'BREAKDOWN_REASON',
      entityId: REASON_ID,
      action: 'CREATE',
      newValue: { name: 'Belt snapped', isActive: true },
      context: { tenantId: TENANT, performedBy: 'user-1' },
    });

    await auditLogRepo.save(built);

    const stored = await auditLogRepo.findByEntity(TENANT, 'BREAKDOWN_REASON', REASON_ID);
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(built.id);
    expect(stored[0].userId).toBe('user-1');
    expect(stored[0].changes).toEqual({ new: { name: 'Belt snapped', isActive: true } });
    // The stored row still hashes to the value the engine gave it, so the chain can be verified later.
    expect(stored[0].hash).toBe(built.hash);
    expect(computeAuditHash(null, auditContent(stored[0]))).toBe(built.hash);
  });
});
