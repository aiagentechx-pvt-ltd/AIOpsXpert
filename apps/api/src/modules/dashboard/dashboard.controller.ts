import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { WorkOrderService } from '../work-order/work-order.service';
import { DashboardService } from './dashboard.service';
import { BaseResponse } from '@aiopsxpert/api-contracts';

@ApiTags('Dashboard')
@ApiBearerAuth('JWT')
@Controller()
export class DashboardController {
  constructor(
    private readonly workOrderService: WorkOrderService,
    private readonly dashboardService: DashboardService
  ) {}

  @Get('health')
  health(): BaseResponse {
    const data = {
      status: 'ok',
      service: 'aiopsxpert-api',
      timestamp: new Date().toISOString()
    };
    return { success: true, data };
  }

  @Get('dashboard')
  async dashboard(@Query('siteId') siteId?: string): Promise<BaseResponse> {
    const data = await this.dashboardService.getMetrics(siteId);
    return { success: true, data };
  }

  @Get('activity-feed')
  async activityFeed(): Promise<BaseResponse> {
    const data = await this.workOrderService.getActivityFeed();
    return { success: true, data };
  }
}
