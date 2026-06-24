import { Injectable, Inject } from '@nestjs/common';
import { TENANT_AI_USAGE_LOG_REPOSITORY, TenantAiUsageLogRepository } from '@aiopsxpert/domain';

@Injectable()
export class AiUsageService {
  constructor(
    @Inject(TENANT_AI_USAGE_LOG_REPOSITORY)
    private readonly usageRepo: TenantAiUsageLogRepository,
  ) {}

  getRecentUsage(tenantId: string, limit: number) {
    return this.usageRepo.recent(tenantId, limit);
  }
}
