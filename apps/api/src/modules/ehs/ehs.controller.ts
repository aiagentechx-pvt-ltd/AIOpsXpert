import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { EhsIncidentStatus, SafetyChecklistStatus } from '@aiopsxpert/domain';
import {
  CompleteChecklistItemDto,
  CreateEhsIncidentReportDto,
  CreateJobSafetyAnalysisDto,
  CreateNearMissReportDto,
  CreateSafetyChecklistDto,
  UpdateEhsIncidentReportDto,
  UpdateJsaStatusDto,
  UpdateSafetyChecklistStatusDto,
} from '@aiopsxpert/api-contracts';
import { EhsService } from './ehs.service';

@ApiTags('EHS')
@ApiBearerAuth('JWT')
@Controller('api/v1/ehs')
export class EhsController {
  constructor(private readonly ehsService: EhsService) {}

  // ─── Incident Reports ────────────────────────────────────────────────────

  @Post('incidents')
  @ApiOperation({ summary: 'Report a safety incident' })
  createIncident(@Body() dto: CreateEhsIncidentReportDto) {
    return this.ehsService.createIncidentReport(dto);
  }

  @Get('incidents')
  @ApiOperation({ summary: 'List safety incident reports' })
  listIncidents(@Query('status') status?: EhsIncidentStatus) {
    return this.ehsService.listIncidentReports(status);
  }

  @Get('incidents/:id')
  getIncident(@Param('id') id: string) {
    return this.ehsService.getIncidentReport(id);
  }

  @Patch('incidents/:id')
  updateIncident(@Param('id') id: string, @Body() dto: UpdateEhsIncidentReportDto) {
    return this.ehsService.updateIncidentReport(id, dto);
  }

  @Get('incidents/summary')
  @ApiOperation({ summary: 'Get incident count by severity for a date range' })
  incidentSummary(@Query('from') from: string, @Query('to') to: string) {
    return this.ehsService.getIncidentSummary(new Date(from), new Date(to));
  }

  // ─── Near-Miss Reports ───────────────────────────────────────────────────

  @Post('near-misses')
  @ApiOperation({ summary: 'Report a near-miss event' })
  createNearMiss(@Body() dto: CreateNearMissReportDto) {
    return this.ehsService.createNearMissReport(dto);
  }

  @Get('near-misses')
  listNearMisses() {
    return this.ehsService.listNearMissReports();
  }

  @Get('near-misses/:id')
  getNearMiss(@Param('id') id: string) {
    return this.ehsService.getNearMissReport(id);
  }

  // ─── Job Safety Analyses ─────────────────────────────────────────────────

  @Post('jsa')
  @ApiOperation({ summary: 'Create a Job Safety Analysis' })
  createJsa(@Body() dto: CreateJobSafetyAnalysisDto) {
    return this.ehsService.createJsa(dto);
  }

  @Get('jsa')
  listJsas() {
    return this.ehsService.listJsas();
  }

  @Get('jsa/:id')
  getJsa(@Param('id') id: string) {
    return this.ehsService.getJsa(id);
  }

  @Patch('jsa/:id/status')
  updateJsaStatus(@Param('id') id: string, @Body() dto: UpdateJsaStatusDto) {
    return this.ehsService.updateJsaStatus(id, dto);
  }

  @Get('work-orders/:woId/jsa')
  @ApiOperation({ summary: 'List JSAs linked to a work order' })
  jsasForWorkOrder(@Param('woId') woId: string) {
    return this.ehsService.getJsasForWorkOrder(woId);
  }

  // ─── Safety Checklists ───────────────────────────────────────────────────

  @Post('checklists')
  @ApiOperation({ summary: 'Create a safety inspection checklist' })
  createChecklist(@Body() dto: CreateSafetyChecklistDto) {
    return this.ehsService.createChecklist(dto);
  }

  @Get('checklists')
  listChecklists(@Query('status') status?: SafetyChecklistStatus) {
    return this.ehsService.listChecklists(status);
  }

  @Get('checklists/overdue')
  overdueChecklists() {
    return this.ehsService.listOverdueChecklists();
  }

  @Get('checklists/:id')
  getChecklist(@Param('id') id: string) {
    return this.ehsService.getChecklist(id);
  }

  @Patch('checklists/:id/items')
  @ApiOperation({ summary: 'Submit an answer for a checklist item' })
  completeItem(@Param('id') id: string, @Body() dto: CompleteChecklistItemDto) {
    return this.ehsService.completeChecklistItem(id, dto);
  }

  @Patch('checklists/:id/status')
  updateChecklistStatus(@Param('id') id: string, @Body() dto: UpdateSafetyChecklistStatusDto) {
    return this.ehsService.updateChecklistStatus(id, dto);
  }

  // ─── Compliance Report ───────────────────────────────────────────────────

  @Get('reports/monthly-safety-summary')
  @ApiOperation({ summary: 'Generate monthly Factory Act safety summary report' })
  monthlySummary(@Query('year') year: string, @Query('month') month: string) {
    return this.ehsService.generateMonthlySafetySummary(parseInt(year, 10), parseInt(month, 10));
  }
}
