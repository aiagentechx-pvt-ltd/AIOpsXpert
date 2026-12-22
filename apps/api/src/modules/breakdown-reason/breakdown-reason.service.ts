import { Inject, Injectable } from '@nestjs/common';
import {
  BREAKDOWN_REASON_REPOSITORY,
  BreakdownReason,
  BreakdownReasonRepository,
  EntityNotFoundError,
  JsonObject,
  TenantContext,
  UnauthorizedError
} from '@aiopsxpert/domain';
import {
  BreakdownReasonResponse,
  CreateBreakdownReasonRequest,
  UpdateBreakdownReasonRequest
} from '@aiopsxpert/api-contracts';
import { createBreakdownReason, reviseBreakdownReason } from '@aiopsxpert/workflow';
import { AppAuditService } from '../audit/app-audit.service';

const AUDIT_ENTITY_TYPE = 'BREAKDOWN_REASON';
const AUDIT_ACTION_CREATE = 'CREATE';
const AUDIT_ACTION_UPDATE = 'UPDATE';

interface ReasonChange {
  action: typeof AUDIT_ACTION_CREATE | typeof AUDIT_ACTION_UPDATE;
  byUserId: string;
  /** Absent when the reason is new. */
  before?: BreakdownReason;
  after: BreakdownReason;
}

/**
 * Reads and changes a tenant's breakdown reason list.
 * The tenant and the user always come from the token (TenantContext), never from the request.
 * The rules are in `libs/workflow/src/breakdown-reason.rules.ts`; every create and update writes one audit row.
 */
@Injectable()
export class BreakdownReasonService {
  constructor(
    @Inject(BREAKDOWN_REASON_REPOSITORY)
    private readonly reasonRepo: BreakdownReasonRepository,
    private readonly auditService: AppAuditService,
    private readonly tenantContext: TenantContext
  ) {}

  /** The reasons a user can pick, ordered by name. */
  async listActive(): Promise<BreakdownReasonResponse[]> {
    const reasons = await this.reasonRepo.listActiveByTenant(this.tenantContext.tenantId);
    return reasons.map(toResponse);
  }

  /** Every reason of the tenant, deactivated ones included, ordered by name. */
  async listAll(): Promise<BreakdownReasonResponse[]> {
    const reasons = await this.reasonRepo.listByTenant(this.tenantContext.tenantId);
    return reasons.map(toResponse);
  }

  /** Adds an active reason to the signed-in tenant's list; refuses a name the tenant already uses. Writes one audit row. */
  async create(request: CreateBreakdownReasonRequest): Promise<BreakdownReasonResponse> {
    const tenantId = this.tenantContext.tenantId;
    const byUserId = this.signedInUserId();

    const existing = await this.reasonRepo.listByTenant(tenantId);
    const created = createBreakdownReason({ tenantId, name: request.name }, existing);
    await this.reasonRepo.save(created);
    await this.audit({ action: AUDIT_ACTION_CREATE, byUserId, after: created });
    return toResponse(created);
  }

  /**
   * Renames, deactivates or reactivates a reason of the signed-in tenant. Another tenant's id is not found;
   * a stale `expectedVersion` is a version conflict. Writes one audit row.
   */
  async update(id: string, request: UpdateBreakdownReasonRequest): Promise<BreakdownReasonResponse> {
    const byUserId = this.signedInUserId();

    // The rules need the tenant's full list to check the name, so the reason is taken from it: one query, not two.
    const existing = await this.reasonRepo.listByTenant(this.tenantContext.tenantId);
    const current = existing.find((reason) => reason.id === id);
    if (!current) {
      throw new EntityNotFoundError('BreakdownReason', id);
    }

    const revised = reviseBreakdownReason(
      current,
      { name: request.name, isActive: request.isActive, expectedVersion: request.expectedVersion },
      existing
    );
    await this.reasonRepo.save(revised);
    await this.audit({ action: AUDIT_ACTION_UPDATE, byUserId, before: current, after: revised });
    return toResponse(revised);
  }

  private signedInUserId(): string {
    const userId = this.tenantContext.userId;
    if (!userId) {
      throw new UnauthorizedError('Changing the breakdown reason list needs a signed-in user: the token carries no user id');
    }
    return userId;
  }

  private async audit(change: ReasonChange): Promise<void> {
    await this.auditService.record({
      entityType: AUDIT_ENTITY_TYPE,
      entityId: change.after.id,
      action: change.action,
      oldValue: change.before ? toAuditValue(change.before) : undefined,
      newValue: toAuditValue(change.after),
      context: {
        tenantId: change.after.tenantId,
        performedBy: change.byUserId,
        requestId: this.tenantContext.requestId,
        correlationId: this.tenantContext.correlationId,
        traceId: this.tenantContext.traceId
      }
    });
  }
}

function toResponse(reason: BreakdownReason): BreakdownReasonResponse {
  return { id: reason.id, name: reason.name, isActive: reason.isActive, version: reason.version };
}

function toAuditValue(reason: BreakdownReason): JsonObject {
  return { name: reason.name, isActive: reason.isActive, version: reason.version };
}
