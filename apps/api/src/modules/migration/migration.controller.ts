import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { MigrationService } from './migration.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantContext } from '@aiopsxpert/domain';

@Controller('api/v1/migration')
export class MigrationController {
  constructor(private readonly migrationService: MigrationService) {}

  @Get('templates')
  getTemplates() {
    return this.migrationService.getTemplates();
  }

  @Get('playbooks')
  getPlaybooks() {
    return this.migrationService.getPlaybooks();
  }

  @Post('jobs')
  async createJob(@Body() payload: any, @CurrentTenant() tenantContext: TenantContext) {
    const tenantId = tenantContext.tenantId;
    return await this.migrationService.createJob(tenantId, payload);
  }

  @Post('jobs/:jobId/process')
  async processJob(@Param('jobId') jobId: string, @Body() body: { data: any[] }, @CurrentTenant() tenantContext: TenantContext) {
    const tenantId = tenantContext.tenantId;
    return await this.migrationService.processJob(tenantId, jobId, body.data);
  }

  @Post('jobs/:jobId/rollback')
  async rollbackJob(
    @Param('jobId') jobId: string,
    @Body() body: { performedBy: string },
    @CurrentTenant() tenantContext: TenantContext,
  ) {
    const tenantId = tenantContext.tenantId;
    return await this.migrationService.rollbackJob(tenantId, jobId, body.performedBy);
  }
}
