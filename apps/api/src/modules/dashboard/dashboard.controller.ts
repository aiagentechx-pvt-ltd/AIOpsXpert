import { BadRequestException, Controller, Get, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WorkOrderService } from '../work-order/work-order.service';
import { DashboardService } from './dashboard.service';
import { BaseResponse } from '@aiopsxpert/api-contracts';

/** Lets a missing site through, which asks for the figures of the tenant. */
const optionalSiteIdPipe = new ParseUUIDPipe({
  optional: true,
  exceptionFactory: () => new BadRequestException('siteId must be a uuid'),
});

@ApiTags('Dashboard')
@ApiBearerAuth('JWT')
@Controller()
export class DashboardController {
  constructor(
    private readonly workOrderService: WorkOrderService,
    private readonly dashboardService: DashboardService,
  ) {}

  @Get('dashboard')
  async dashboard(@Query('siteId', optionalSiteIdPipe) siteId?: string): Promise<BaseResponse> {
    const data = await this.dashboardService.getMetrics(siteId);
    return { success: true, data };
  }

  @Get('activity-feed')
  async activityFeed(): Promise<BaseResponse> {
    const data = await this.workOrderService.getActivityFeed();
    return { success: true, data };
  }
}
