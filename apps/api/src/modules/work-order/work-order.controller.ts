import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import {
  AssignTaskRequest,
  ApproveWorkOrderRequest,
  CreateInspectionRequest,
  CreateWorkOrderRequest,
  GenerateTasksRequest,
  ReassignTaskRequest,
  TransitionTaskRequest,
  RevokeWorkOrderRequest,
  ReviewWorkOrderRequest,
  ReopenWorkOrderRequest,
  BulkReassignTasksRequest,
} from '@aiopsxpert/api-contracts';
import { WorkOrderService } from './work-order.service';
import { GpsValidationGuard } from '../field-service/gps-validation.guard';
import { RequireGps } from '../field-service/require-gps.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';

@ApiTags('Work Orders')
@ApiBearerAuth('JWT')
@Controller()
export class WorkOrderController {
  constructor(private readonly workOrderService: WorkOrderService) {}

  @Get('work-orders')
  async listWorkOrders(
    @Query('createdBy') createdBy?: string,
    @Query('assetId') assetId?: string
  ): Promise<any> {
    if (createdBy) {
      return this.workOrderService.listWorkOrdersByCreator(createdBy);
    }
    if (assetId) {
      return this.workOrderService.listWorkOrdersByAsset(assetId);
    }
    return this.workOrderService.listWorkOrders();
  }

  @Get('work-orders/:id')
  async getWorkOrderById(@Param('id') id: string): Promise<any> {
    return this.workOrderService.getWorkOrderById(id);
  }

  @Post('work-orders')
  async createWorkOrder(@Body() body: CreateWorkOrderRequest, @CurrentUser() userId: string): Promise<any> {
    return this.workOrderService.createWorkOrder({ ...body, createdBy: userId });
  }

  @Get('work-orders/:id/tasks')
  async listTasks(@Param('id') id: string): Promise<any> {
    return this.workOrderService.listTasks(id);
  }

  @Post('work-orders/:id/tasks/generate')
  async generateTasks(@Param('id') id: string, @Body() body: GenerateTasksRequest): Promise<any> {
    return this.workOrderService.generateTasks(id, body);
  }

  @Post('tasks/:taskId/assign')
  async assignTask(@Param('taskId') taskId: string, @Body() body: AssignTaskRequest): Promise<any> {
    return this.workOrderService.assignTask(taskId, body);
  }

  @Post('tasks/:taskId/start')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 50, enforceGeofence: true })
  async startTask(
    @Param('taskId') taskId: string,
    @Body() body: TransitionTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.startTask(taskId, { ...body, byUserId: userId });
  }

  @Post('tasks/:taskId/complete')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 50, enforceGeofence: true })
  async completeTask(
    @Param('taskId') taskId: string,
    @Body() body: TransitionTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.completeTask(taskId, { ...body, byUserId: userId });
  }

  @Post('tasks/:taskId/pause')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 50, enforceGeofence: true })
  async pauseTask(
    @Param('taskId') taskId: string,
    @Body() body: TransitionTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.pauseTask(taskId, { ...body, byUserId: userId });
  }

  @Post('tasks/:taskId/resume')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 50, enforceGeofence: true })
  async resumeTask(
    @Param('taskId') taskId: string,
    @Body() body: TransitionTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.resumeTask(taskId, { ...body, byUserId: userId });
  }

  @Post('tasks/:taskId/unable-to-fix')
  async markUnableToFix(
    @Param('taskId') taskId: string,
    @Body() body: TransitionTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.markUnableToFix(taskId, { ...body, byUserId: userId });
  }

  @Post('tasks/:taskId/reassign')
  async reassignTask(
    @Param('taskId') taskId: string,
    @Body() body: ReassignTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.reassignTask(taskId, { ...body, byUserId: userId });
  }

  @Post('tasks/bulk-reassign')
  async bulkReassignTasks(
    @Body() body: BulkReassignTasksRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.bulkReassignTasks({ ...body, byUserId: userId });
  }

  @Post('tasks/:taskId/request-parts')
  async requestParts(
    @Param('taskId') taskId: string,
    @Body() body: TransitionTaskRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.requestParts(taskId, { ...body, byUserId: userId });
  }

  @Get('tasks/unable-to-fix')
  async getUnableToFixTasks(): Promise<any> {
    return this.workOrderService.listUnableToFixTasks();
  }

  @Get('tasks/assigned/:userId')
  async getAssignedTasks(@Param('userId') userId: string): Promise<any> {
    return this.workOrderService.getAssignedTasks(userId);
  }

  @Post('work-orders/:id/approve')
  async approveWorkOrder(
    @Param('id') id: string,
    @Body() body: ApproveWorkOrderRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.approveWorkOrder(id, { ...body, byUserId: userId });
  }

  @Post('work-orders/:id/review')
  async reviewWorkOrder(
    @Param('id') id: string,
    @Body() body: ReviewWorkOrderRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.reviewWorkOrder(id, { ...body, byUserId: userId });
  }

  @Post('work-orders/:id/reopen')
  async reopenWorkOrder(
    @Param('id') id: string,
    @Body() body: ReopenWorkOrderRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.reopenWorkOrder(id, { ...body, byUserId: userId });
  }

  @Post('work-orders/:id/cancel')
  async cancelWorkOrder(
    @Param('id') id: string,
    @Body() body: RevokeWorkOrderRequest,
    @CurrentUser() userId: string,
  ): Promise<any> {
    return this.workOrderService.cancelWorkOrder(id, { ...body, byUserId: userId });
  }

  @Post('work-orders/:id/inspections')
  async createInspection(@Param('id') id: string, @Body() body: CreateInspectionRequest): Promise<any> {
    return this.workOrderService.createInspection(id, body);
  }

  @Get('work-orders/:id/inspections')
  async listInspections(@Param('id') id: string): Promise<any> {
    return this.workOrderService.listInspections(id);
  }

  @Get('qr/assets/:assetId')
  async assetQr(@Param('assetId') assetId: string): Promise<any> {
    return this.workOrderService.getAssetQrView(assetId);
  }
}
