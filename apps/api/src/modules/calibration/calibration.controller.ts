import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { CalibrationService } from './calibration.service';
import { 
  CreateCalibrationScheduleDto, 
  UpdateCalibrationScheduleDto, 
  RecordCalibrationDto, 
  IssueCertificateDto 
} from '@aiopsxpert/api-contracts';
import { TenantContext } from '@aiopsxpert/domain';

@ApiTags('Calibration')
@ApiBearerAuth('JWT')
@Controller('calibration')
export class CalibrationController {
  constructor(
    private readonly calibrationService: CalibrationService,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  // --- Schedules ---

  @Get('schedules')
  async listSchedules(@Query('assetId') assetId?: string) {
    return this.calibrationService.listSchedules(this.tenantId, assetId);
  }

  @Get('schedules/:id')
  async getSchedule(@Param('id') id: string) {
    return this.calibrationService.getSchedule(this.tenantId, id);
  }

  @Post('schedules')
  async createSchedule(@Body() dto: CreateCalibrationScheduleDto) {
    return this.calibrationService.createSchedule(this.tenantId, dto);
  }

  @Patch('schedules/:id')
  async updateSchedule(@Param('id') id: string, @Body() dto: UpdateCalibrationScheduleDto) {
    return this.calibrationService.updateSchedule(this.tenantId, id, dto);
  }

  @Delete('schedules/:id')
  async deleteSchedule(@Param('id') id: string) {
    return this.calibrationService.deleteSchedule(this.tenantId, id);
  }

  // --- Records ---

  @Get('records')
  async listRecords(@Query('assetId') assetId?: string, @Query('scheduleId') scheduleId?: string) {
    return this.calibrationService.listRecords(this.tenantId, assetId, scheduleId);
  }

  @Post('records')
  async recordCalibration(@Body() dto: RecordCalibrationDto) {
    return this.calibrationService.recordCalibration(this.tenantId, dto);
  }

  // --- Certificates ---

  @Get('certificates')
  async listCertificates(@Query('assetId') assetId?: string) {
    return this.calibrationService.listCertificates(this.tenantId, assetId);
  }

  @Get('certificates/:id')
  async getCertificate(@Param('id') id: string) {
    return this.calibrationService.getCertificate(this.tenantId, id);
  }

  @Post('certificates')
  async issueCertificate(@Body() dto: IssueCertificateDto) {
    return this.calibrationService.issueCertificate(this.tenantId, dto);
  }

  /**
   * Streams an ISO 17025 PDF certificate. Used by the web "View certificate" link
   * and embedded into emails sent to customers.
   */
  @Get('certificates/:id/pdf')
  async getCertificatePdf(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const ok = await this.calibrationService.streamCertificatePdf(this.tenantId, id, res);
    if (!ok) {
      throw new NotFoundException({
        intlCode: 'error.calibration.certificate_not_found',
        message: 'Calibration certificate not found',
      });
    }
  }

  // --- Dashboard ---

  @Get('dashboard')
  async getDashboard() {
    return this.calibrationService.getDashboard(this.tenantId);
  }
}
