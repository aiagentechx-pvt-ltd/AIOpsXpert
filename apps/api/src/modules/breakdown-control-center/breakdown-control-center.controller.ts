import { Controller, Get, Query } from '@nestjs/common';
import { BreakdownAnalyticsQueryDto, BreakdownFilterOptionsResponse, BreakdownSummaryResponse } from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { BreakdownControlCenterService } from './breakdown-control-center.service';

/** The permission is on the class, so a route added here later is protected without having to remember its own decorator. */
@Controller('breakdown-control-center')
@RequirePermissions('breakdown-control-center:read')
export class BreakdownControlCenterController {
  constructor(private readonly breakdownControlCenterService: BreakdownControlCenterService) {}

  @Get('summary')
  getSummary(@Query() query: BreakdownAnalyticsQueryDto): Promise<BreakdownSummaryResponse> {
    return this.breakdownControlCenterService.getSummary(query);
  }

  @Get('filter-options')
  getFilterOptions(): Promise<BreakdownFilterOptionsResponse> {
    return this.breakdownControlCenterService.getFilterOptions();
  }
}
