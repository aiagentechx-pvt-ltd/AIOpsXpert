import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  CreateIncidentDto,
  DispatchIncidentDto,
  ResolveIncidentDto,
  ReviewIncidentDto,
} from '@aiopsxpert/api-contracts';
import { IncidentStatus } from '@aiopsxpert/domain';
import { IncidentService } from './incident.service';

@Controller('incidents')
export class IncidentController {
  constructor(private readonly incidentService: IncidentService) {}

  @Post()
  create(@Body() body: CreateIncidentDto) {
    return this.incidentService.create(body);
  }

  @Get()
  list(@Query('status') status?: IncidentStatus) {
    return this.incidentService.list(status);
  }

  @Get('asset/:assetId')
  listForAsset(@Param('assetId') assetId: string) {
    return this.incidentService.listForAsset(assetId);
  }

  @Get(':id')
  getById(@Param('id') id: string) {
    return this.incidentService.getById(id);
  }

  @Post(':id/acknowledge')
  acknowledge(@Param('id') id: string) {
    return this.incidentService.acknowledge(id);
  }

  @Post(':id/dispatch')
  dispatch(@Param('id') id: string, @Body() body: DispatchIncidentDto) {
    return this.incidentService.dispatch(id, body);
  }

  @Post(':id/contain')
  contain(@Param('id') id: string) {
    return this.incidentService.contain(id);
  }

  @Post(':id/resolve')
  resolve(@Param('id') id: string, @Body() body: ResolveIncidentDto) {
    return this.incidentService.resolve(id, body);
  }

  @Post(':id/review')
  review(@Param('id') id: string, @Body() body: ReviewIncidentDto) {
    return this.incidentService.review(id, body);
  }
}
