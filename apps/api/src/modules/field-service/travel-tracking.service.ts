import { Injectable, Inject } from '@nestjs/common';
import { 
  TRAVEL_LOG_REPOSITORY, 
  TravelLogRepository,
  TenantContext,
  GpsCoordinates,
  WorkOrderRepository,
  WORK_ORDER_REPOSITORY,
  SiteRepository,
  SITE_REPOSITORY,
  WoTaskStatus,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { GpsEngine } from '@aiopsxpert/gps';
import { createId } from '@aiopsxpert/utils';

@Injectable()
export class TravelTrackingService {
  constructor(
    @Inject(TRAVEL_LOG_REPOSITORY)
    private readonly travelLogRepo: TravelLogRepository,
    @Inject(WORK_ORDER_REPOSITORY)
    private readonly workOrderRepo: WorkOrderRepository,
    @Inject(SITE_REPOSITORY)
    private readonly siteRepo: SiteRepository,
    private readonly tenantContext: TenantContext,
    private readonly gpsEngine: GpsEngine
  ) {}

  private get tenantId() {
    return this.tenantContext.tenantId;
  }

  async checkInToSite(workOrderId: string, workerLocation: GpsCoordinates, userId: string) {
    const tenantId = this.tenantId;
    const wo = await this.workOrderRepo.findById(tenantId, workOrderId);
    if (!wo) {
      throw new EntityNotFoundError('WorkOrder', workOrderId);
    }

    if (!wo.siteId) {
      throw new EntityNotFoundError('Site');
    }

    const site = await this.siteRepo.findById(tenantId, wo.siteId);
    if (!site || !site.latitude || !site.longitude) {
      throw new EntityNotFoundError('Site', wo.siteId);
    }

    const siteLocation: GpsCoordinates = {
      lat: site.latitude,
      lng: site.longitude,
      accuracy: 0,
      timestamp: new Date()
    };

    const radius = site.geofenceRadiusMeters || 100;
    
    // Will throw GeofenceViolationError if outside
    this.gpsEngine.enforceSiteGeofence(workerLocation, siteLocation, radius);

    // Get the most recent travel log for this WO and update it
    const logs = await this.travelLogRepo.findByWorkOrder(tenantId, workOrderId);
    const activeLog = logs.find(l => l.userId === userId && !l.isGeofenceVerified);

    let distanceKm = 0;
    if (activeLog && activeLog.startCoords) {
      const distanceMeters = this.gpsEngine.calculateDistance(activeLog.startCoords, workerLocation);
      distanceKm = distanceMeters / 1000;
    }

    const logToSave = activeLog ? {
      ...activeLog,
      endCoords: workerLocation,
      distanceKm,
      arrivedAt: new Date(),
      isGeofenceVerified: true
    } : {
      id: createId('tvl'),
      tenantId,
      userId,
      workOrderId,
      endCoords: workerLocation,
      arrivedAt: new Date(),
      isGeofenceVerified: true
    };

    return this.travelLogRepo.save(logToSave);
  }

  async startTravel(workOrderId: string, startCoords: GpsCoordinates, userId: string) {
    return this.travelLogRepo.save({
      id: createId('tvl'),
      tenantId: this.tenantId,
      userId,
      workOrderId,
      startCoords,
      endCoords: startCoords, // Same initially
      startedAt: new Date(),
      arrivedAt: new Date(),
      isGeofenceVerified: false
    });
  }

  async getTravelLogsByWorkOrder(workOrderId: string) {
    return this.travelLogRepo.findByWorkOrder(this.tenantId, workOrderId);
  }

  /**
   * Updates the active travel log with the latest breadcrumb. Called by the mobile
   * app every ~30s while travel is in progress. Accumulates traveled distance using
   * the previous endCoords as the segment start so the total reflects the actual
   * path rather than a straight line between start and finish.
   */
  async updateLocation(workOrderId: string, location: GpsCoordinates, userId: string) {
    const tenantId = this.tenantId;
    const logs = await this.travelLogRepo.findByWorkOrder(tenantId, workOrderId);
    const activeLog = logs.find((l) => l.userId === userId && !l.isGeofenceVerified);
    if (!activeLog) {
      // No active travel — create a fresh log so we don't drop breadcrumbs on the floor.
      return this.travelLogRepo.save({
        id: createId('tvl'),
        tenantId,
        userId,
        workOrderId,
        startCoords: location,
        endCoords: location,
        startedAt: new Date(),
        arrivedAt: new Date(),
        isGeofenceVerified: false,
      });
    }

    const previous = activeLog.endCoords ?? activeLog.startCoords ?? location;
    const segmentMeters = this.gpsEngine.calculateDistance(previous, location);
    const segmentKm = segmentMeters / 1000;

    return this.travelLogRepo.save({
      ...activeLog,
      endCoords: location,
      distanceKm: Number(((activeLog.distanceKm ?? 0) + segmentKm).toFixed(3)),
    });
  }
}
