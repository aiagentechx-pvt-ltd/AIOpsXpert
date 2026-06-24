import { SetMetadata } from '@nestjs/common';

export const REQUIRE_GPS_KEY = 'requireGps';

export interface RequireGpsOptions {
  /**
   * Maximum horizontal accuracy radius the device may report, in metres. Anything
   * larger means the GPS hasn't actually locked in yet (often 1000m+ indoors).
   */
  maxAccuracyMeters?: number;

  /**
   * When true, also verify that the worker is physically inside the site's geofence.
   * Tenant must have `enforceGpsGeofence = true` for this to be enforced.
   */
  enforceGeofence?: boolean;

  /**
   * Maximum allowed age (in seconds) for the GPS reading. Stops a tech from spoofing
   * their location by replaying yesterday's coordinates. Default 120s.
   */
  maxAgeSeconds?: number;
}

export const RequireGps = (options?: RequireGpsOptions) => SetMetadata(REQUIRE_GPS_KEY, options || {});
