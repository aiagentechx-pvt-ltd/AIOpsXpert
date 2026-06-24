import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TenantContext, WoSummaryResult } from '@aiopsxpert/domain';
import { WoSummaryService } from './wo-summary.service';

@ApiTags('Work Orders')
@ApiBearerAuth('JWT')
@Controller('api/v1/work-orders')
export class WoSummaryController {
  constructor(
    private readonly summaryService: WoSummaryService,
    private readonly tenantContext: TenantContext,
  ) {}

  @Get(':id/summary')
  async getSummary(@Param('id') id: string): Promise<WoSummaryResult> {
    return this.summaryService.getSummary(this.tenantContext.tenantId, id);
  }

  @Post(':id/summary/regenerate')
  async regenerate(
    @Param('id') id: string,
    @Body() body: { feedback?: string },
  ): Promise<WoSummaryResult> {
    return this.summaryService.regenerate(this.tenantContext.tenantId, id, body.feedback);
  }
}
