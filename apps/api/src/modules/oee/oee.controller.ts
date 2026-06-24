import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { OeeService } from './oee.service';
import { LogDowntimeRequest, LogProductionRunRequest } from '@aiopsxpert/api-contracts';
import { CAPABILITY } from '@aiopsxpert/domain';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';

@ApiTags('OEE')
@ApiBearerAuth('JWT')
@Controller('oee')
@RequiresCapability(CAPABILITY.OEE)
export class OeeController {
  constructor(private readonly oeeService: OeeService) {}

  @Get('summary')
  getSummary(
    @Query('siteId') siteId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const fromDate = from ? new Date(from) : undefined;
    const toDate = to ? new Date(to) : undefined;
    return this.oeeService.getOeeSummary(siteId, fromDate, toDate);
  }

  @Get('trend')
  getTrend(
    @Query('assetId') assetId: string,
    @Query('period') period: 'daily' | 'weekly' | 'monthly' = 'daily',
    @Query('days') days: string = '30',
  ) {
    return this.oeeService.getOeeTrend(assetId, period, parseInt(days, 10));
  }

  @Post('downtime')
  logDowntime(@Body() body: LogDowntimeRequest) {
    return this.oeeService.logDowntime(body);
  }

  @Get('downtime/:assetId')
  getDowntimeEvents(@Param('assetId') assetId: string) {
    return this.oeeService.getDowntimeEvents(assetId);
  }

  @Post('production-runs')
  logProductionRun(@Body() body: LogProductionRunRequest) {
    return this.oeeService.logProductionRun(body);
  }

  @Get('benchmark')
  getBenchmark(
    @Query('groupBy') groupBy: 'site' | 'assetType' = 'site',
    @Query('days') days: string = '30',
  ) {
    return this.oeeService.getBenchmark(groupBy, parseInt(days, 10));
  }
}
