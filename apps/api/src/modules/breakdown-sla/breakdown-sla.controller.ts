import { Body, Controller, Get, Put } from '@nestjs/common';
import { BreakdownSlaTargetResponse, SaveBreakdownSlaTargetsRequest } from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { BreakdownSlaService } from './breakdown-sla.service';

/** The permission is on the class, so a route added here later is protected without having to remember its own decorator. */
@Controller('settings/breakdown-sla-targets')
@RequirePermissions('settings:manage')
export class BreakdownSlaController {
  constructor(private readonly breakdownSlaService: BreakdownSlaService) {}

  @Get()
  list(): Promise<BreakdownSlaTargetResponse[]> {
    return this.breakdownSlaService.list();
  }

  @Put()
  saveAll(@Body() body: SaveBreakdownSlaTargetsRequest): Promise<BreakdownSlaTargetResponse[]> {
    return this.breakdownSlaService.saveAll(body);
  }
}
