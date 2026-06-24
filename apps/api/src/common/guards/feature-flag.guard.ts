import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  Capability,
  CapabilityDisabledError,
  TENANT_CONFIG_REPOSITORY,
  TenantConfigRepository,
  hasCapability,
} from '@aiopsxpert/domain';
import { REQUIRES_CAPABILITY_KEY } from '../decorators/requires-capability.decorator';

/**
 * Gates HTTP routes behind tenant capabilities.
 *
 * - Routes without `@RequiresCapability(...)` always pass.
 * - For a single capability, the tenant must have it enabled.
 * - For an array, the tenant only needs ONE of the listed capabilities.
 *
 * Throws `CapabilityDisabledError` (mapped to 404 by the global exception
 * filter — we hide rather than 403 so a menu probe can't enumerate features).
 */
@Injectable()
export class FeatureFlagGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TENANT_CONFIG_REPOSITORY)
    private readonly tenantConfigRepo: TenantConfigRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirement = this.reflector.getAllAndOverride<Capability | Capability[]>(
      REQUIRES_CAPABILITY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requirement) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const tenantId: string | undefined =
      request.tenantContext?.tenantId ?? request.user?.tenantId ?? request.headers['x-tenant-id'];

    if (!tenantId) {
      // Tenant middleware should already have rejected this; if it didn't, treat
      // as missing capability rather than leaking a 500.
      throw new CapabilityDisabledError(
        Array.isArray(requirement) ? requirement.join('|') : requirement,
      );
    }

    const config = await this.tenantConfigRepo.findByTenantId(tenantId);
    const tenantCapabilities = config?.capabilities ?? [];

    const required = Array.isArray(requirement) ? requirement : [requirement];
    const allowed = required.some((cap) => hasCapability(tenantCapabilities, cap));

    if (!allowed) {
      throw new CapabilityDisabledError(required.join('|'));
    }

    return true;
  }
}
