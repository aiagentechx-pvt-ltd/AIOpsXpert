import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  BreakdownReasonResponse,
  CreateBreakdownReasonRequest,
  UpdateBreakdownReasonRequest
} from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { BreakdownReasonService } from './breakdown-reason.service';

/** For pickers: any signed-in user of the tenant may read the active reasons, as with the work-order routes. */
@Controller('breakdown-reasons')
export class BreakdownReasonPickerController {
  constructor(private readonly breakdownReasonService: BreakdownReasonService) {}

  @Get()
  listActive(): Promise<BreakdownReasonResponse[]> {
    return this.breakdownReasonService.listActive();
  }
}

/**
 * Managing the list. The permission is on the class, so a route added here later is protected
 * without having to remember its own decorator.
 */
@Controller('settings/breakdown-reasons')
@RequirePermissions('settings:manage')
export class BreakdownReasonSettingsController {
  constructor(private readonly breakdownReasonService: BreakdownReasonService) {}

  @Get()
  listAll(): Promise<BreakdownReasonResponse[]> {
    return this.breakdownReasonService.listAll();
  }

  @Post()
  create(@Body() body: CreateBreakdownReasonRequest): Promise<BreakdownReasonResponse> {
    return this.breakdownReasonService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateBreakdownReasonRequest): Promise<BreakdownReasonResponse> {
    return this.breakdownReasonService.update(id, body);
  }
}
