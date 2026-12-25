import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ValidationPipe } from '@nestjs/common';
import { AuditEngine } from '@aiopsxpert/audit';
import { SaveBreakdownSlaTargetsRequest } from '@aiopsxpert/api-contracts';
import {
  AuditLog,
  BreakdownSlaTarget,
  BreakdownSlaTargetRepository,
  TenantContext,
  UnauthorizedError,
  UnitOfWork,
  VersionConflictError,
  WorkOrderPriority,
} from '@aiopsxpert/domain';
import { AppAuditService } from '../audit/app-audit.service';
import { InMemoryAuditLogRepository, NoSignatures } from '../audit/in-memory-audit.test';
import { BreakdownSlaService } from './breakdown-sla.service';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
const ADMIN_USER_ID = 'user-admin';

const HIGH_A: BreakdownSlaTarget = {
  id: 'target-a-high',
  tenantId: TENANT_A,
  priority: WorkOrderPriority.High,
  responseMinutes: 15,
  repairMinutes: 60,
  version: 2,
};
const MEDIUM_A: BreakdownSlaTarget = {
  ...HIGH_A,
  id: 'target-a-medium',
  priority: WorkOrderPriority.Medium,
  responseMinutes: 60,
  repairMinutes: 240,
};
const HIGH_B: BreakdownSlaTarget = { ...HIGH_A, id: 'target-b-high', tenantId: TENANT_B };

const HIGH_EDIT = { priority: WorkOrderPriority.High, responseMinutes: 10, repairMinutes: 45, expectedVersion: 2 };
const FIRST_LOW = { priority: WorkOrderPriority.Low, responseMinutes: 240, repairMinutes: 1440 };

class InMemoryBreakdownSlaTargetRepository implements BreakdownSlaTargetRepository {
  /** The tenant of every call, in order, so a test can show no other tenant was ever asked for. */
  readonly tenantIdsUsed: string[] = [];

  constructor(public stored: BreakdownSlaTarget[]) {}

  async listByTenant(tenantId: string): Promise<BreakdownSlaTarget[]> {
    this.tenantIdsUsed.push(tenantId);
    return this.stored.filter((target) => target.tenantId === tenantId);
  }

  async saveAll(targets: BreakdownSlaTarget[]): Promise<BreakdownSlaTarget[]> {
    this.tenantIdsUsed.push(...targets.map((target) => target.tenantId));
    const savedIds = targets.map((target) => target.id);
    this.stored = [...this.stored.filter((target) => !savedIds.includes(target.id)), ...targets];
    return targets;
  }
}

/** Refuses the audit rows of one target, until `refusedEntityId` is cleared. */
class RefusingAuditLogRepository extends InMemoryAuditLogRepository {
  refusedEntityId?: string;

  async save(log: AuditLog): Promise<AuditLog> {
    if (log.entityId === this.refusedEntityId) throw new Error(`Audit row for ${log.entityId} refused`);
    return super.save(log);
  }
}

/** Puts the targets and the audit rows back when the work fails, as a rolled back transaction does. */
class InMemoryUnitOfWork implements UnitOfWork {
  constructor(
    private readonly targetRepo: InMemoryBreakdownSlaTargetRepository,
    private readonly auditLogRepo: InMemoryAuditLogRepository,
  ) {}

  async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    const targetsBefore = this.targetRepo.stored;
    const auditRowCountBefore = this.auditLogRepo.saved.length;
    try {
      return await work();
    } catch (error) {
      this.targetRepo.stored = targetsBefore;
      this.auditLogRepo.saved.splice(auditRowCountBefore);
      throw error;
    }
  }
}

function setUp(signedIn: { tenantId: string; userId?: string } = { tenantId: TENANT_A, userId: ADMIN_USER_ID }) {
  const targetRepo = new InMemoryBreakdownSlaTargetRepository([HIGH_A, MEDIUM_A, HIGH_B]);
  const auditLogRepo = new RefusingAuditLogRepository();
  const auditService = new AppAuditService(auditLogRepo, new NoSignatures(), new AuditEngine());
  const unitOfWork = new InMemoryUnitOfWork(targetRepo, auditLogRepo);
  const service = new BreakdownSlaService(targetRepo, auditService, TenantContext.create(signedIn), unitOfWork);
  return { service, targetRepo, auditLogRepo };
}

describe('BreakdownSlaService', () => {
  it('#91 TC2 saving targets is audited per priority', async () => {
    const { service, targetRepo, auditLogRepo } = setUp();

    await service.saveAll({ targets: [HIGH_EDIT, FIRST_LOW] });

    const storedLow = targetRepo.stored.find((target) => target.priority === WorkOrderPriority.Low);
    expect(auditLogRepo.saved).toHaveLength(2);
    expect(auditLogRepo.saved).toContainEqual(
      expect.objectContaining({
        tenantId: TENANT_A,
        entityType: 'BREAKDOWN_SLA_TARGET',
        entityId: HIGH_A.id,
        action: 'UPDATE',
        userId: ADMIN_USER_ID,
        changes: {
          old: { priority: 'high', responseMinutes: 15, repairMinutes: 60, version: 2 },
          new: { priority: 'high', responseMinutes: 10, repairMinutes: 45, version: 3 },
        },
      }),
    );
    expect(auditLogRepo.saved).toContainEqual(
      expect.objectContaining({
        tenantId: TENANT_A,
        entityType: 'BREAKDOWN_SLA_TARGET',
        entityId: storedLow?.id,
        action: 'CREATE',
        userId: ADMIN_USER_ID,
        changes: { old: undefined, new: { priority: 'low', responseMinutes: 240, repairMinutes: 1440, version: 1 } },
      }),
    );
  });

  it('#91 TC3 a stale save returns a version conflict', async () => {
    const { service, targetRepo, auditLogRepo } = setUp();

    const staleSave = service.saveAll({ targets: [FIRST_LOW, { ...HIGH_EDIT, expectedVersion: 1 }] });

    await expect(staleSave).rejects.toBeInstanceOf(VersionConflictError);
    expect(targetRepo.stored).toEqual([HIGH_A, MEDIUM_A, HIGH_B]);
    expect(auditLogRepo.saved).toHaveLength(0);
  });

  it("#91 TC4 targets are always the signed-in tenant's", async () => {
    const { service, targetRepo, auditLogRepo } = setUp();
    const bodyNamingTenantB = { tenantId: TENANT_B, targets: [{ ...HIGH_EDIT, tenantId: TENANT_B }] };
    // The same pipe options as in main.ts, so the service gets what a real request would give it.
    const request: SaveBreakdownSlaTargetsRequest = await new ValidationPipe({ transform: true, whitelist: true }).transform(
      bodyNamingTenantB,
      { type: 'body', metatype: SaveBreakdownSlaTargetsRequest },
    );

    await service.saveAll(request);
    await service.list();

    expect(new Set(targetRepo.tenantIdsUsed)).toEqual(new Set([TENANT_A]));
    expect(targetRepo.stored).toContainEqual(HIGH_B);
    expect(auditLogRepo.saved.map((log) => log.tenantId)).toEqual([TENANT_A]);
  });

  it("#91 a save returns all the tenant's targets, not only the saved ones", async () => {
    const { service } = setUp();

    const targets = await service.saveAll({ targets: [HIGH_EDIT] });

    expect(targets).toHaveLength(2);
    expect(targets).toContainEqual({ priority: 'high', responseMinutes: 10, repairMinutes: 45, version: 3 });
    expect(targets).toContainEqual({ priority: 'medium', responseMinutes: 60, repairMinutes: 240, version: 2 });
  });

  it('#91 a save without a signed-in user is refused, because the audit row needs one', async () => {
    const { service, targetRepo, auditLogRepo } = setUp({ tenantId: TENANT_A });

    await expect(service.saveAll({ targets: [HIGH_EDIT] })).rejects.toBeInstanceOf(UnauthorizedError);

    expect(targetRepo.stored).toContainEqual(HIGH_A);
    expect(auditLogRepo.saved).toHaveLength(0);
  });

  it('#217 TC1 the targets and their audit rows are saved in one unit of work: a refused row undoes the change, and the same request then works', async () => {
    const { service, targetRepo, auditLogRepo } = setUp();
    auditLogRepo.refusedEntityId = HIGH_A.id;

    await expect(service.saveAll({ targets: [HIGH_EDIT] })).rejects.toThrow('refused');

    expect(targetRepo.stored).toEqual([HIGH_A, MEDIUM_A, HIGH_B]);

    auditLogRepo.refusedEntityId = undefined;
    const targets = await service.saveAll({ targets: [HIGH_EDIT] });

    expect(targets).toContainEqual({ priority: 'high', responseMinutes: 10, repairMinutes: 45, version: 3 });
    expect(auditLogRepo.saved).toHaveLength(1);
  });

  it('#217 TC1 the targets and their audit rows are saved in one unit of work: a refused second row undoes both', async () => {
    const { service, targetRepo, auditLogRepo } = setUp();
    const mediumEdit = { ...HIGH_EDIT, priority: WorkOrderPriority.Medium };
    auditLogRepo.refusedEntityId = MEDIUM_A.id;

    await expect(service.saveAll({ targets: [HIGH_EDIT, mediumEdit] })).rejects.toThrow('refused');

    expect(targetRepo.stored).toEqual([HIGH_A, MEDIUM_A, HIGH_B]);
    expect(auditLogRepo.saved).toEqual([]);
  });
});
