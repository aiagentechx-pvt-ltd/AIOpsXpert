import { describe, expect, it } from 'vitest';
import {
  AuditLog,
  AuditLogRepository,
  BreakdownReason,
  BreakdownReasonRepository,
  ElectronicSignature,
  ElectronicSignatureRepository,
  EntityNotFoundError,
  TenantContext,
  UnauthorizedError
} from '@aiopsxpert/domain';
import { AuditEngine } from '@aiopsxpert/audit';
import { VersionConflictError } from '@aiopsxpert/workflow';
import { AppAuditService } from '../audit/app-audit.service';
import { BreakdownReasonService } from './breakdown-reason.service';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
const ADMIN_USER_ID = 'user-admin';

class InMemoryBreakdownReasonRepository implements BreakdownReasonRepository {
  /** The tenant of every call, in order, so a test can show no other tenant was ever asked for. */
  readonly tenantIdsUsed: string[] = [];

  constructor(private reasons: BreakdownReason[]) {}

  async listByTenant(tenantId: string): Promise<BreakdownReason[]> {
    this.tenantIdsUsed.push(tenantId);
    return this.reasons.filter((reason) => reason.tenantId === tenantId).sort((a, b) => a.name.localeCompare(b.name));
  }

  async listActiveByTenant(tenantId: string): Promise<BreakdownReason[]> {
    const reasons = await this.listByTenant(tenantId);
    return reasons.filter((reason) => reason.isActive);
  }

  async findById(tenantId: string, id: string): Promise<BreakdownReason | null> {
    const reasons = await this.listByTenant(tenantId);
    return reasons.find((reason) => reason.id === id) ?? null;
  }

  async findByIds(tenantId: string, ids: string[]): Promise<BreakdownReason[]> {
    const reasons = await this.listByTenant(tenantId);
    return reasons.filter((reason) => ids.includes(reason.id));
  }

  async save(reason: BreakdownReason): Promise<BreakdownReason> {
    this.tenantIdsUsed.push(reason.tenantId);
    this.reasons = [...this.reasons.filter((stored) => stored.id !== reason.id), reason];
    return reason;
  }

  stored(id: string): BreakdownReason | undefined {
    return this.reasons.find((reason) => reason.id === id);
  }
}

class InMemoryAuditLogRepository implements AuditLogRepository {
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
}

class NoSignatures implements ElectronicSignatureRepository {
  async save(signature: ElectronicSignature): Promise<ElectronicSignature> {
    return signature;
  }

  async findByEntity(): Promise<ElectronicSignature[]> {
    return [];
  }
}

function reasonFor(tenantId: string, id: string, name: string): BreakdownReason {
  return { id, tenantId, name, isActive: true, version: 1 };
}

function setUp(signedIn: { tenantId: string; userId?: string } = { tenantId: TENANT_A, userId: ADMIN_USER_ID }) {
  const reasonRepo = new InMemoryBreakdownReasonRepository([
    reasonFor(TENANT_A, 'reason-motor', 'Motor failure'),
    reasonFor(TENANT_A, 'reason-belt', 'Belt snapped'),
    { ...reasonFor(TENANT_A, 'reason-sensor', 'Old sensor fault'), isActive: false },
    reasonFor(TENANT_B, 'reason-b-gearbox', 'Gearbox jammed')
  ]);
  const auditLogRepo = new InMemoryAuditLogRepository();
  const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
  const service = new BreakdownReasonService(reasonRepo, auditService, TenantContext.create(signedIn));
  return { service, reasonRepo, auditLogRepo };
}

describe('BreakdownReasonService', () => {
  it('#82 TC2 reasons are always read and written for the signed-in tenant', async () => {
    const { service, reasonRepo, auditLogRepo } = setUp();

    await service.listActive();
    await service.listAll();
    const created = await service.create({ name: 'Bearing seized', tenantId: TENANT_B });
    await service.update('reason-belt', { name: 'Belt torn', expectedVersion: 1, tenantId: TENANT_B });

    expect(new Set(reasonRepo.tenantIdsUsed)).toEqual(new Set([TENANT_A]));
    expect(reasonRepo.stored(created.id)?.tenantId).toBe(TENANT_A);
    expect(reasonRepo.stored('reason-belt')?.tenantId).toBe(TENANT_A);
    expect(auditLogRepo.saved.map((log) => log.tenantId)).toEqual([TENANT_A, TENANT_A]);
  });

  it('#82 TC3 another tenant\'s reason cannot be edited', async () => {
    const { service, reasonRepo, auditLogRepo } = setUp();

    const edit = service.update('reason-b-gearbox', { name: 'Renamed by tenant A', expectedVersion: 1 });

    await expect(edit).rejects.toThrow(new EntityNotFoundError('BreakdownReason', 'reason-b-gearbox'));
    expect(reasonRepo.stored('reason-b-gearbox')?.name).toBe('Gearbox jammed');
    expect(auditLogRepo.saved).toHaveLength(0);
  });

  it('#82 TC4 a stale edit returns a version conflict', async () => {
    const { service, reasonRepo, auditLogRepo } = setUp();
    await service.update('reason-belt', { name: 'Belt torn', expectedVersion: 1 });

    const staleEdit = service.update('reason-belt', { isActive: false, expectedVersion: 1 });

    await expect(staleEdit).rejects.toBeInstanceOf(VersionConflictError);
    expect(reasonRepo.stored('reason-belt')).toMatchObject({ name: 'Belt torn', isActive: true, version: 2 });
    expect(auditLogRepo.saved).toHaveLength(1);
  });

  it('#82 TC5 every change to the reason list is audited', async () => {
    const { service, auditLogRepo } = setUp();

    const created = await service.create({ name: 'Bearing seized' });
    await service.update(created.id, { isActive: false, expectedVersion: created.version });

    expect(auditLogRepo.saved).toHaveLength(2);
    expect(auditLogRepo.saved[0]).toMatchObject({
      entityType: 'BREAKDOWN_REASON',
      entityId: created.id,
      action: 'CREATE',
      userId: ADMIN_USER_ID,
      changes: { old: undefined, new: { name: 'Bearing seized', isActive: true, version: 1 } }
    });
    expect(auditLogRepo.saved[1]).toMatchObject({
      entityType: 'BREAKDOWN_REASON',
      entityId: created.id,
      action: 'UPDATE',
      userId: ADMIN_USER_ID,
      changes: {
        old: { name: 'Bearing seized', isActive: true, version: 1 },
        new: { name: 'Bearing seized', isActive: false, version: 2 }
      }
    });
  });

  it('#82 TC6 pickers get active reasons only', async () => {
    const { service } = setUp();

    const pickable = await service.listActive();

    expect(pickable).toEqual([
      { id: 'reason-belt', name: 'Belt snapped', isActive: true, version: 1 },
      { id: 'reason-motor', name: 'Motor failure', isActive: true, version: 1 }
    ]);
  });

  it('the settings list includes deactivated reasons', async () => {
    const { service } = setUp();

    const all = await service.listAll();

    expect(all.map((reason) => reason.name)).toEqual(['Belt snapped', 'Motor failure', 'Old sensor fault']);
  });

  it('a change without a signed-in user is refused, because the audit row needs one', async () => {
    const { service, reasonRepo, auditLogRepo } = setUp({ tenantId: TENANT_A });

    await expect(service.create({ name: 'Bearing seized' })).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(service.update('reason-belt', { isActive: false, expectedVersion: 1 })).rejects.toBeInstanceOf(
      UnauthorizedError
    );

    expect(reasonRepo.stored('reason-belt')?.isActive).toBe(true);
    expect(auditLogRepo.saved).toHaveLength(0);
  });
});
