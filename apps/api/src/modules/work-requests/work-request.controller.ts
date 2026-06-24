import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { CreateWorkRequestRequest, UpdateWorkRequestStatusRequest } from '@aiopsxpert/api-contracts';
import { WorkRequestService } from './work-request.service';
import { Public } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Work Requests')
@Controller('work-requests')
export class WorkRequestController {
  constructor(private readonly workRequestService: WorkRequestService) {}

  @Post()
  async create(@Body() body: CreateWorkRequestRequest) {
    return this.workRequestService.create(body);
  }

  @Get()
  async findAll() {
    return this.workRequestService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.workRequestService.findOne(id);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateWorkRequestStatusRequest
  ) {
    return this.workRequestService.updateStatus(id, body);
  }

  @Post(':id/convert')
  async convertToWorkOrder(@Param('id') id: string, @CurrentUser() userId: string) {
    return this.workRequestService.convertToWorkOrder(id, userId);
  }

  @ApiTags('Public')
  @ApiOperation({ summary: 'Submit a work request via public portal' })
  @ApiResponse({ status: 201, description: 'Work request submitted successfully' })
  @Public()
  @Post('public')
  async createPublic(
    @Body() body: CreateWorkRequestRequest,
    @Req() req: any
  ) {
    const token = req.headers['x-public-token'] as string;
    if (!token) {
      throw new Error('Public access token missing');
    }
    return this.workRequestService.createPublic(body, token);
  }
}
