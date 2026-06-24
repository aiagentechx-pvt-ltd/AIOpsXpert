import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { CAPABILITY } from '@aiopsxpert/domain';
import { ReportService } from './report.service';
import { CreateReportDefinitionRequest } from '@aiopsxpert/api-contracts';
import { AccreditationFramework } from '@aiopsxpert/reporting';

@ApiTags('Reports')
@ApiBearerAuth('JWT')
@Controller('reports')
export class ReportController {
  constructor(private readonly service: ReportService) {}

  @Post()
  async create(@Body() input: CreateReportDefinitionRequest) {
    const data = await this.service.createDefinition(input);
    return { success: true, data };
  }

  @Get()
  async list() {
    const data = await this.service.listDefinitions();
    return { success: true, data };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const data = await this.service.getDefinition(id);
    return { success: true, data };
  }

  @Get(':id/execute')
  async execute(@Param('id') id: string, @Query() params: any) {
    const data = await this.service.executeReport(id, params);
    return { success: true, data };
  }

  /**
   * Generate a NABH / TJC / NABL compliance audit pack for a single asset.
   * Returns a structured JSON payload ready for download or PDF rendering.
   * Gated: requires NABH capability on the tenant.
   */
  @Post('audit-pack')
  @RequiresCapability(CAPABILITY.NABH)
  @ApiOperation({ summary: 'Generate compliance audit pack (NABH/TJC/NABL)' })
  @ApiQuery({ name: 'assetId', required: true })
  @ApiQuery({ name: 'from', required: true, description: 'ISO date string' })
  @ApiQuery({ name: 'to', required: true, description: 'ISO date string' })
  @ApiQuery({ name: 'framework', enum: ['NABH', 'TJC', 'NABL'], required: false })
  async generateAuditPack(
    @Query('assetId') assetId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('framework') framework: string = 'NABH',
  ) {
    const data = await this.service.generateAuditPack({
      assetId,
      from: new Date(from),
      to: new Date(to),
      framework: framework as AccreditationFramework,
    });
    return { success: true, data };
  }
}
