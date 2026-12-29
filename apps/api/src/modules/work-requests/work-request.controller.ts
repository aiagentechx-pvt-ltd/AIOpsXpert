import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateWorkRequestRequest, UpdateWorkRequestStatusRequest } from '@aiopsxpert/api-contracts';
import { WorkRequestService } from './work-request.service';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { ApiTags } from '@nestjs/swagger';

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
}
