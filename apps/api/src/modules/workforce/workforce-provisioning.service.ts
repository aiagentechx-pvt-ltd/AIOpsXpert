import { Inject, Injectable, Logger } from '@nestjs/common';
import { TenantContext, WORKFORCE_REPOSITORY, WorkforceRepository } from '@aiopsxpert/domain';
import { buildWorkforceUserFromIdentity } from '@aiopsxpert/assignment';

/**
 * Ensures every assignable IAM user has an MMS workforce record keyed by their
 * IAM user id (rule: libs/assignment workforce-identity.ts).
 *
 * - Creates a missing record; never modifies an existing one (MMS owns role,
 *   skills and device token once the record exists).
 * - Checks each tenant+user once per process, so steady-state requests do no
 *   database work.
 * - Never throws: a provisioning failure must not fail the user's request; the
 *   pair is not cached, so the next request retries.
 */
@Injectable()
export class WorkforceProvisioningService {
  private readonly logger = new Logger(WorkforceProvisioningService.name);
  private readonly ensured = new Set<string>();

  constructor(@Inject(WORKFORCE_REPOSITORY) private readonly workforceRepo: WorkforceRepository) {}

  async ensureFromContext(context: TenantContext | undefined): Promise<void> {
    if (!context?.tenantId || !context.userId) return;
    const key = `${context.tenantId}:${context.userId}`;
    if (this.ensured.has(key)) return;

    const candidate = buildWorkforceUserFromIdentity({
      tenantId: context.tenantId,
      userId: context.userId,
      displayName: context.displayName,
      roleTypes: context.roleTypes,
    });
    if (!candidate) {
      this.ensured.add(key);
      return;
    }

    try {
      const existing = await this.workforceRepo.findUserById(context.tenantId, context.userId);
      if (!existing) {
        await this.workforceRepo.saveUser(candidate);
        this.logger.log(`Provisioned workforce user ${candidate.id} (${candidate.role}) for tenant ${candidate.tenantId}`);
      }
      this.ensured.add(key);
    } catch (err) {
      this.logger.warn(
        `Workforce provisioning failed for user ${context.userId} (tenant ${context.tenantId}); will retry on a later request: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}
