import { Controller, Get, UseGuards } from '@nestjs/common';
import { TenantGuard, PermissionGuard } from '../../common/guards/auth.guard';
import { TenantContext } from '@aiopsxpert/domain';
import { EscalationService } from './escalation.service';

@Controller('escalations')
@UseGuards(TenantGuard)
export class EscalationAlertsController {
  constructor(
    private readonly escalationService: EscalationService,
    private readonly tenantContext: TenantContext
  ) {}

  @Get('active')
  async getActiveEscalations() {
    return this.escalationService.getActiveEscalations(this.tenantContext.tenantId);
  }
}
