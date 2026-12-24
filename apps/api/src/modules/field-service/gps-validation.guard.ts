import { Injectable, CanActivate, ExecutionContext, BadRequestException, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_GPS_KEY, RequireGpsOptions } from './require-gps.decorator';
import { GpsEngine } from '@aiopsxpert/gps';
import { createUuidPipe } from '../../common/decorators/uuid-param.decorator';
import { 
  TENANT_CONFIG_REPOSITORY, TenantConfigRepository,
  WORK_ORDER_REPOSITORY, WorkOrderRepository,
  SITE_REPOSITORY, SiteRepository,
  TASK_REPOSITORY, TaskRepository,
  TenantContext
} from '@aiopsxpert/domain';

@Injectable()
export class GpsValidationGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Inject(TENANT_CONFIG_REPOSITORY) private configRepo: TenantConfigRepository,
    @Inject(WORK_ORDER_REPOSITORY) private woRepo: WorkOrderRepository,
    @Inject(SITE_REPOSITORY) private siteRepo: SiteRepository,
    @Inject(TASK_REPOSITORY) private taskRepo: TaskRepository,
    private tenantContext: TenantContext,
    private readonly gpsEngine: GpsEngine
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredGpsOptions = this.reflector.getAllAndOverride<RequireGpsOptions>(REQUIRE_GPS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredGpsOptions) {
      return true; // GPS not required
    }

    const request = context.switchToHttp().getRequest();
    const headers = request.headers;
    const tenantId = this.tenantContext.tenantId;

    const latStr = headers['x-gps-lat'];
    const lngStr = headers['x-gps-lng'];
    const accStr = headers['x-gps-accuracy'];
    const tsStr = headers['x-gps-timestamp'];

    // 1. Check if GPS is strictly mandatory for the tenant
    const config = await this.configRepo.findByTenantId(tenantId);

    // If headers are missing, check if it's strictly enforced
    if (!latStr || !lngStr || !accStr) {
      if (config?.enforceGpsGeofence) {
        throw new BadRequestException({
          intlCode: 'error.gps.coords_missing',
          message:
            'GPS coordinates missing from headers (x-gps-lat, x-gps-lng, x-gps-accuracy) but GPS tracking is strictly enforced for this tenant.',
        });
      }
      // If not strictly enforced and missing, we let them proceed but attach null coords
      request.gpsCoords = null;
      return true;
    }

    const lat = parseFloat(latStr as string);
    const lng = parseFloat(lngStr as string);
    const accuracy = parseFloat(accStr as string);

    if (isNaN(lat) || isNaN(lng) || isNaN(accuracy)) {
      throw new BadRequestException({
        intlCode: 'error.gps.coords_invalid',
        message: 'Invalid GPS coordinates format',
      });
    }

    // Use the device-reported capture timestamp when available; the freshness check
    // protects against replayed coordinates. Falls back to server time so the
    // validate-accuracy path still works for legacy mobile builds.
    const capturedAt = tsStr ? new Date(String(tsStr)) : new Date();
    if (tsStr && isNaN(capturedAt.getTime())) {
      throw new BadRequestException({
        intlCode: 'error.gps.timestamp_invalid',
        message: 'x-gps-timestamp must be an ISO 8601 or epoch-ms value',
      });
    }

    const coords = { lat, lng, accuracy, timestamp: capturedAt };

    // Validate accuracy
    const maxAccuracy = requiredGpsOptions.maxAccuracyMeters || 100;
    this.gpsEngine.validateGpsAccuracy(coords, maxAccuracy);

    // Validate freshness — defends against spoofed (replayed) coordinates.
    const maxAge = requiredGpsOptions.maxAgeSeconds ?? 120;
    this.gpsEngine.validateGpsFreshness(coords, maxAge);

    // Enforce geofence if requested AND tenant has it enabled
    if (requiredGpsOptions.enforceGeofence && config?.enforceGpsGeofence) {
      let siteId: string | undefined;
      const params = request.params;

      if (params.taskId) {
        // Guards run before the controller checks its parameters, so the same check runs here first.
        await createUuidPipe('taskId').transform(params.taskId, { type: 'param' });
        const task = await this.taskRepo.findTaskById(tenantId, params.taskId);
        if (task) {
          const wo = await this.woRepo.findById(tenantId, task.workOrderId);
          if (wo && wo.siteId) {
            siteId = wo.siteId;
          }
        }
      } else if (params.workOrderId) {
        const wo = await this.woRepo.findById(tenantId, params.workOrderId);
        if (wo && wo.siteId) {
          siteId = wo.siteId;
        }
      }

      if (siteId) {
        const site = await this.siteRepo.findById(tenantId, siteId);
        if (site && site.latitude && site.longitude) {
          const siteLocation = { lat: site.latitude, lng: site.longitude, accuracy: 0, timestamp: new Date() };
          this.gpsEngine.enforceSiteGeofence(coords, siteLocation, site.geofenceRadiusMeters || 100);
        }
      }
    }

    // Attach to request for later use in controllers/services
    request.gpsCoords = coords;

    return true;
  }
}
