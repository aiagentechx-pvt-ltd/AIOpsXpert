import { Inject, Injectable } from '@nestjs/common';
import {
  BREAKDOWN_SLA_TARGET_REPOSITORY,
  BreakdownSlaTarget,
  BreakdownSlaTargetRepository,
  JsonObject,
  TenantContext,
  UNIT_OF_WORK,
  UnauthorizedError,
  UnitOfWork,
} from '@aiopsxpert/domain';
import { BreakdownSlaTargetResponse, SaveBreakdownSlaTargetsRequest } from '@aiopsxpert/api-contracts';
import { reviseBreakdownSlaTargets } from '@aiopsxpert/workflow';
import { AppAuditService } from '../audit/app-audit.service';

const AUDIT_ENTITY_TYPE = 'BREAKDOWN_SLA_TARGET';
const AUDIT_ACTION_CREATE = 'CREATE';
const AUDIT_ACTION_UPDATE = 'UPDATE';

interface TargetChange {
  byUserId: string;
  /** Absent when the priority had no target. */
  before?: BreakdownSlaTarget;
  after: BreakdownSlaTarget;
}

/**
 * Reads and changes a tenant's breakdown SLA targets.
 * The tenant and the user always come from the token (TenantContext), never from the request.
 * The rules are in `libs/workflow/src/breakdown-sla.rules.ts`; every saved target writes one audit row.
 */
@Injectable()
export class BreakdownSlaService {
  constructor(
    @Inject(BREAKDOWN_SLA_TARGET_REPOSITORY)
    private readonly targetRepo: BreakdownSlaTargetRepository,
    private readonly auditService: AppAuditService,
    private readonly tenantContext: TenantContext,
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** The signed-in tenant's targets, in no fixed order. A priority without a target is left out. */
  async list(): Promise<BreakdownSlaTargetResponse[]> {
    const targets = await this.targetRepo.listByTenant(this.tenantContext.tenantId);
    return targets.map(toResponse);
  }

  /**
   * Saves the targets in the request with their audit rows, all or none, and returns all the tenant's targets.
   * A stale `expectedVersion` is a version conflict.
   */
  async saveAll(request: SaveBreakdownSlaTargetsRequest): Promise<BreakdownSlaTargetResponse[]> {
    const byUserId = this.signedInUserId();
    // Only repositories that use `inUnitOfWork` (libs/database) are rolled back. Both repositories used here do.
    await this.unitOfWork.runInTransaction(() => this.saveTargetsWithAuditRows(request, byUserId));
    return this.list();
  }

  private async saveTargetsWithAuditRows(request: SaveBreakdownSlaTargetsRequest, byUserId: string): Promise<void> {
    const tenantId = this.tenantContext.tenantId;
    const existing = await this.targetRepo.listByTenant(tenantId);
    const revised = reviseBreakdownSlaTargets(tenantId, existing, request.targets);
    await this.targetRepo.saveAll(revised);
    // One audit write per target is fine here: a request holds at most one for each of the four priorities.
    for (const after of revised) {
      await this.audit({ byUserId, before: existing.find((target) => target.id === after.id), after });
    }
  }

  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('Changing the breakdown SLA targets needs a signed-in user: the token carries no user id');
    }
    return userId;
  }

  private async audit(change: TargetChange): Promise<void> {
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: change.after.id,
      action: change.before ? AUDIT_ACTION_UPDATE : AUDIT_ACTION_CREATE,
      oldValue: change.before ? toAuditValue(change.before) : undefined,
      newValue: toAuditValue(change.after),
      context: {
        tenantId: change.after.tenantId,
        performedBy: change.byUserId,
        requestId: this.tenantContext.requestId,
        correlationId: this.tenantContext.correlationId,
        traceId: this.tenantContext.traceId,
      },
    });
  }
}

function toResponse(target: BreakdownSlaTarget): BreakdownSlaTargetResponse {
  return {
    priority: target.priority,
    responseMinutes: target.responseMinutes,
    repairMinutes: target.repairMinutes,
    version: target.version,
  };
}

/** The audit row records what an administrator sees; the target's id and tenant have columns of their own there. */
function toAuditValue(target: BreakdownSlaTarget): JsonObject {
  // Spread because TypeScript does not accept an interface where a JsonObject is expected.
  return { ...toResponse(target) };
}
