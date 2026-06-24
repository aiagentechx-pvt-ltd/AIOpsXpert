import { Controller, Get, Post, Body, Param, Put, Delete, Patch, UseGuards, Query } from '@nestjs/common';
import { PlanEnforcementGuard, RequirePlanLimit } from '../pricing/plan-enforcement.guard';
import { WorkforceService } from './workforce.service';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { 
  CreateUserRequest, 
  CreatePoolRequest, 
  CreateWorkerSessionRequest
} from '@aiopsxpert/api-contracts';

@Controller('workforce')
@RequirePermissions('workforce:read')
export class WorkforceController {
  constructor(private readonly workforceService: WorkforceService) {}

  @Get('users')
  listUsers() {
    return this.workforceService.listUsers();
  }

  @Get('users/:id')
  getUser(@Param('id') id: string) {
    return this.workforceService.getUser(id);
  }

  @Post('users/:id/device-token')
  registerDeviceToken(
    @Param('id') id: string,
    @Body('token') token: string
  ) {
    return this.workforceService.registerDeviceToken(id, token);
  }

  @Post('users')
  @UseGuards(PlanEnforcementGuard)
  @RequirePlanLimit('user')
  createUser(@Body() body: CreateUserRequest) {
    return this.workforceService.createUser(body);
  }

  @Get('pools')
  listPools() {
    return this.workforceService.listPools();
  }

  @Get('pools/:id')
  getPool(@Param('id') id: string) {
    return this.workforceService.getPool(id);
  }

  @Post('pools')
  createPool(@Body() body: CreatePoolRequest) {
    return this.workforceService.createPool(body);
  }

  @Get('sessions/active')
  listActiveSessions() {
    return this.workforceService.listActiveSessions();
  }

  @Post('sessions')
  createSession(@Body() body: CreateWorkerSessionRequest) {
    return this.workforceService.createWorkerSession(body);
  }

  @Get('availability')
  getAvailability(
    @Query('status') status?: string,
    @Query('skill') skill?: string,
    @Query('siteId') siteId?: string,
    @Query('sortBy') sortBy?: 'name' | 'loadScore' | 'status',
  ) {
    return this.workforceService.getAvailabilitySummary({ status, skill, siteId, sortBy });
  }

  @Post('availability/assign')
  @RequirePermissions('workforce:write')
  manualAssign(@Body() body: { userId: string; woTaskId: string }) {
    return this.workforceService.manualAssign(body.userId, body.woTaskId);
  }

  @Get('utilisation')
  getUtilisationMetrics() {
    return this.workforceService.getUtilisationMetrics();
  }
}
