import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { CAPABILITY } from '@aiopsxpert/domain';
import { AssetHealthService } from './asset-health.service';

@ApiTags('Asset Health')
@ApiBearerAuth('JWT')
@RequiresCapability(CAPABILITY.ASSET_HEALTH)
@Controller()
export class AssetHealthController {
  constructor(private readonly service: AssetHealthService) {}

  @Get('assets/:id/health')
  @ApiOperation({ summary: 'Get current asset health score with component breakdown' })
  async getHealth(@Param('id') id: string) {
    const data = await this.service.getHealthScore(id);
    return { success: true, data };
  }

  @Get('assets/:id/health/history')
  @ApiOperation({ summary: 'Get asset health score trend over N days' })
  @ApiQuery({ name: 'days', type: Number, required: false })
  async getHistory(@Param('id') id: string, @Query('days') days?: string) {
    const data = await this.service.getHistory(id, days ? parseInt(days, 10) : 30);
    return { success: true, data };
  }

  @Get('assets/health/portfolio')
  @ApiOperation({ summary: 'Get latest health score for all assets (fleet view)' })
  @ApiQuery({ name: 'siteId', required: false })
  async getPortfolio(@Query('siteId') siteId?: string) {
    const data = await this.service.getPortfolio(siteId);
    return { success: true, data };
  }

  @Get('assets/:id/reliability')
  @ApiOperation({ summary: 'Get MTTR, MTBF, uptime, failure recurrence and lifecycle cost for an asset' })
  @ApiQuery({ name: 'days', type: Number, required: false })
  async getReliability(@Param('id') id: string, @Query('days') days?: string) {
    const data = await this.service.getReliabilityKpis(id, days ? parseInt(days, 10) : 90);
    return { success: true, data };
  }
}
