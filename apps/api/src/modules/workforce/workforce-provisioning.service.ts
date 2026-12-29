import { Inject, Injectable, Logger } from '@nestjs/common';
import { TenantContext, WORKFORCE_REPOSITORY, WorkforceRepository } from '@aiopsxpert/domain';
import { buildWorkforceUserFromIdentity } from '@aiopsxpert/assignment';

/**
 * Ensures every assignable IAM user has an MMS workforce record keyed by their
 * IAM user id (rule: libs/assignment workforce-identity.ts), and that the record
 * names the sites of their latest sign-in.
 *
 * - Creates a missing record. In an existing one it changes the sites only (MMS
 *   owns role, skills and device token once the record exists).
 * - Checks each tenant+user once per process until their sites change, so
 *   steady-state requests do no database work.
 * - Never throws: a provisioning failure must not fail the user's request; the
 *   user is not remembered, so the next request retries.
 */
@Injectable()
export class WorkforceProvisioningService {
  private readonly logger = new Logger(WorkforceProvisioningService.name);
  /** For each tenant+user, the sites that were last checked. */
  private readonly checkedSitesKeys = new Map<string, string>();

  constructor(@Inject(WORKFORCE_REPOSITORY) private readonly workforceRepo: WorkforceRepository) {}

  async ensureFromContext(context: TenantContext | undefined): Promise<void> {
    if (!context?.tenantId || !context.userId) return;
    const userKey = `${context.tenantId}:${context.userId}`;

    try {
      // Stands inside the `try` because nothing checks the token's list: one in a wrong form must not fail the request.
      const tokenSitesKey = toSitesKey(context.siteIds);
      if (this.checkedSitesKeys.get(userKey) === tokenSitesKey) return;

      const existing = await this.workforceRepo.findUserById(context.tenantId, context.userId);
      if (!existing) {
        await this.createUserIfAssignable(context, context.userId);
      } else if (toSitesKey(existing.siteIds ?? []) !== tokenSitesKey) {
        // Without the device token, `saveUser` keeps the stored one, which another request may just have changed.
        await this.workforceRepo.saveUser({ ...existing, siteIds: [...context.siteIds], deviceToken: undefined });
      }
      this.checkedSitesKeys.set(userKey, tokenSitesKey);
    } catch (err) {
      this.logger.warn(
        `Workforce provisioning failed for user ${context.userId} (tenant ${context.tenantId}); will retry on a later request: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async createUserIfAssignable(context: TenantContext, userId: string): Promise<void> {
    const candidate = buildWorkforceUserFromIdentity({
      tenantId: context.tenantId,
      userId,
      displayName: context.displayName,
      roleTypes: context.roleTypes,
      siteIds: context.siteIds,
    });
    if (!candidate) return;

    await this.workforceRepo.saveUser(candidate);
    this.logger.log(`Provisioned workforce user ${candidate.id} (${candidate.role}) for tenant ${candidate.tenantId}`);
  }
}

/** The same text for the same sites in any order. */
function toSitesKey(siteIds: readonly string[]): string {
  return JSON.stringify([...siteIds].sort());
}
