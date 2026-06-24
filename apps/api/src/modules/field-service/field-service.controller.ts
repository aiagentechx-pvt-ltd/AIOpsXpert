import { Controller, Post, Get, Param, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TravelTrackingService } from './travel-tracking.service';
import { DispatchService } from './dispatch.service';
import { GpsValidationGuard } from './gps-validation.guard';
import { RequireGps } from './require-gps.decorator';
import { Request } from 'express';

// Extend Express Request to include gpsCoords and user
interface AuthenticatedRequest extends Request {
  user: { id: string };
  gpsCoords: import('@aiopsxpert/domain').GpsCoordinates;
}

@ApiTags('Field Service')
@ApiBearerAuth('JWT')
@Controller('field-service')
export class FieldServiceController {
  constructor(
    private readonly trackingService: TravelTrackingService,
    private readonly dispatch: DispatchService,
  ) {}

  @Get('dispatch/snapshot')
  async dispatchSnapshot() {
    return this.dispatch.getSnapshot();
  }

  @Post('start-travel/:workOrderId')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 200, enforceGeofence: false })
  async startTravel(@Param('workOrderId') workOrderId: string, @Req() req: AuthenticatedRequest) {
    // Assuming JwtAuthGuard is globally applied, req.user will be populated
    return this.trackingService.startTravel(workOrderId, req.gpsCoords, req.user.id);
  }

  @Post('check-in/:workOrderId')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 50, enforceGeofence: true, maxAgeSeconds: 60 })
  async checkIn(@Param('workOrderId') workOrderId: string, @Req() req: AuthenticatedRequest) {
    return this.trackingService.checkInToSite(workOrderId, req.gpsCoords, req.user.id);
  }

  /**
   * Mobile breadcrumb: called every ~30s while travel is in progress so the dispatcher
   * map shows a real-time technician position and the saved travel log reflects the
   * actual route (not just start + endpoint).
   */
  @Post('location-update/:workOrderId')
  @UseGuards(GpsValidationGuard)
  @RequireGps({ maxAccuracyMeters: 200, enforceGeofence: false, maxAgeSeconds: 90 })
  async locationUpdate(@Param('workOrderId') workOrderId: string, @Req() req: AuthenticatedRequest) {
    return this.trackingService.updateLocation(workOrderId, req.gpsCoords, req.user.id);
  }

  @Get('travel-logs/:workOrderId')
  async getTravelLogs(@Param('workOrderId') workOrderId: string) {
    return this.trackingService.getTravelLogsByWorkOrder(workOrderId);
  }
}
