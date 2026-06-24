import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ExecutionContext } from '@nestjs/common';

@Injectable()
export class TenantThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    // If the request has an API key context, use its tenant ID
    if (req.apiKeyContext && req.apiKeyContext.tenantId) {
      return req.apiKeyContext.tenantId;
    }
    
    // If the request has a tenant context from standard auth, use it
    if (req.tenantContext && req.tenantContext.tenantId) {
      return req.tenantContext.tenantId;
    }

    // Fallback to IP address if no tenant context is available (e.g. public, unauthenticated routes)
    return req.ips?.length ? req.ips[0] : req.ip;
  }
}
