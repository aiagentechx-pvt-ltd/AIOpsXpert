import { Controller, Get, Post, Body, Param, Put, Delete, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PmService } from './pm.service';
import {
  CreatePmScheduleRequest,
  UpdatePmScheduleRequest,
  RecordMeterReadingRequest,
  SkipPmRequest,
  CreateShutdownWindowRequest
} from '@aiopsxpert/api-contracts';
import { CurrentUser } from '../../common/decorators/user.decorator';

@ApiTags('Preventive Maintenance')
@ApiBearerAuth('JWT')
@Controller('pm')
export class PmController {
  constructor(private readonly pmService: PmService) {}

  @Post('schedules')
  async createSchedule(@Body() body: CreatePmScheduleRequest) {
    return this.pmService.createSchedule(body as any);
  }

  @Get('schedules')
  async getSchedules() {
    return this.pmService.getSchedules();
  }

  @Get('schedules/:id')
  async getSchedule(@Param('id') id: string) {
    return this.pmService.getScheduleById(id);
  }

  @Put('schedules/:id')
  async updateSchedule(
    @Param('id') id: string,
    @Body() body: UpdatePmScheduleRequest,
    @CurrentUser() userId: string,
  ) {
    return this.pmService.updateSchedule(id, body as any, userId);
  }

  @Delete('schedules/:id')
  async deleteSchedule(@Param('id') id: string) {
    return this.pmService.deleteSchedule(id);
  }

  @Post('schedules/:id/generate')
  async generateWorkOrder(
    @Param('id') id: string,
    @CurrentUser() userId: string,
  ) {
    return this.pmService.generateWorkOrder(id, userId);
  }

  @Post('schedules/:id/skip')
  async skipSchedule(
    @Param('id') id: string,
    @Body() body: SkipPmRequest,
    @CurrentUser() userId: string,
  ) {
    return this.pmService.skipSchedule(id, body.reason, userId);
  }

  @Get('calendar')
  async getCalendarData(
    @Query('month') month: string,
    @Query('year') year: string
  ) {
    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (isNaN(m) || isNaN(y)) {
      return { error: 'month and year query params are required and must be integers' };
    }
    return this.pmService.getCalendarData(m, y);
  }

  @Post('auto-generate')
  async runAutoGeneration() {
    const count = await this.pmService.runAutoGeneration();
    return { message: `Auto-generation complete. Created ${count} work order(s).`, count };
  }

  @Post('meter-readings')
  async recordMeterReading(
    @Body() body: RecordMeterReadingRequest,
    @CurrentUser() userId: string,
  ) {
    return this.pmService.recordMeterReading(body.assetId, body.value, body.meterType, userId);
  }

  @Get('forecast')
  async getForecast(
    @Query('assetId') assetId?: string,
    @Query('siteId') siteId?: string,
    @Query('months') months?: string
  ) {
    const m = months ? parseInt(months, 10) : 3;
    return this.pmService.getForecast(assetId, siteId, m);
  }

  @Get('schedules/:id/logs')
  async getExecutionLogs(@Param('id') id: string) {
    return this.pmService.getExecutionLogs(id);
  }

  @Get('shutdown-windows')
  async getShutdownWindows() {
    return this.pmService.getShutdownWindows();
  }

  @Post('shutdown-windows')
  async createShutdownWindow(@Body() body: CreateShutdownWindowRequest) {
    return this.pmService.createShutdownWindow(body as any);
  }

  @Get('categories')
  async getCategories() {
    return this.pmService.getCategories();
  }

  @Get('config')
  async getTenantConfig() {
    return this.pmService.getTenantConfig();
  }

  @Get('metrics')
  async getMetrics() {
    return this.pmService.getMetrics();
  }

  @Get('overdue')
  async getOverduePms() {
    return this.pmService.getOverduePms();
  }

  @Get('forecast/resources')
  async getResourceForecast(
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('siteId') siteId?: string
  ) {
    return this.pmService.getResourceForecast(from, to, siteId);
  }

  @Post('schedules/:id/activate')
  async activateSchedule(
    @Param('id') id: string,
    @CurrentUser() userId: string,
  ) {
    return this.pmService.activateSchedule(id, userId);
  }

  @Post('schedules/:id/deactivate')
  async deactivateSchedule(
    @Param('id') id: string,
    @Body('reason') reason: string | undefined,
    @CurrentUser() userId: string,
  ) {
    return this.pmService.deactivateSchedule(id, reason, userId);
  }
}
