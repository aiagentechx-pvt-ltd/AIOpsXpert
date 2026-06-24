import { Controller, Get, Post, Query, Param, Body } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TenantContext } from '@aiopsxpert/domain';
import { AppAuditService } from './app-audit.service';
import { AuditQueryService } from './audit-query.service';

@ApiTags('Audit')
@ApiBearerAuth('JWT')
@Controller('audit')
export class AuditController {
  constructor(
    private readonly tenantContext: TenantContext,
    private readonly auditService: AppAuditService,
    private readonly auditQueryService: AuditQueryService,
  ) {}

  @Get('verify')
  async verifyChain(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
  ) {
    return this.auditService.verifyChain(this.tenantContext.tenantId, entityType, entityId);
  }

  @Get('logs')
  async getLogs(
    @Query('skip') skip = 0,
    @Query('take') take = 50,
    @Query('entityType') entityType?: string,
    @Query('userId') userId?: string,
  ) {
    return this.auditQueryService.getLogs(
      this.tenantContext.tenantId,
      Number(skip),
      Number(take),
      { entityType, userId },
    );
  }

  @Get('logs/:entityType/:entityId')
  async getEntityLogs(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    return this.auditQueryService.getEntityLogs(this.tenantContext.tenantId, entityType, entityId);
  }

  @Post('signatures')
  async recordSignature(@Body() body: any) {
    return this.auditQueryService.recordSignature(this.tenantContext.tenantId, body);
  }

  @Get('signatures/:entityType/:entityId')
  async getEntitySignatures(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    return this.auditQueryService.getEntitySignatures(this.tenantContext.tenantId, entityType, entityId);
  }
}
