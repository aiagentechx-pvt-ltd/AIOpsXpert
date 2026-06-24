import { GpsCoordinates } from '@aiopsxpert/domain';
import { DomainError, StaleGpsReadingError } from '@aiopsxpert/domain';

export { StaleGpsReadingError };

export class GpsAccuracyError extends DomainError {
  constructor(public accuracy: number, public maxAccuracy: number) {
    super(`GPS accuracy of ${accuracy}m is not sufficient (max ${maxAccuracy}m allowed)`);
    this.name = 'GpsAccuracyError';
  }
}

export class GeofenceViolationError extends DomainError {
  constructor(public distance: number, public radius: number) {
    super(`Geofence violation: Distance is ${distance.toFixed(1)}m, which exceeds radius of ${radius}m`);
    this.name = 'GeofenceViolationError';
  }
}

/**
 * Coarse accuracy classification used by dispatch maps to pick a pin colour.
 * Ground-truth bands lifted from Android Fused Location Provider docs:
 *  - high   : <10 m   (open sky, modern phone)
 *  - medium : 10-30 m (city, urban canyon)
 *  - low    : 30-100 m (indoors near windows)
 *  - poor   : >100 m  (deep indoors / network only)
 */
export type GpsAccuracyBand = 'high' | 'medium' | 'low' | 'poor';

export function classifyGpsAccuracy(coords: GpsCoordinates): GpsAccuracyBand {
  if (coords.accuracy < 10) return 'high';
  if (coords.accuracy < 30) return 'medium';
  if (coords.accuracy < 100) return 'low';
  return 'poor';
}

export class GpsEngine {
  /**
   * Calculates distance between two GPS coordinates in meters using the Haversine formula.
   */
  calculateDistance(coord1: GpsCoordinates, coord2: GpsCoordinates): number {
    const R = 6371e3; // Earth radius in meters
    const lat1 = (coord1.lat * Math.PI) / 180;
    const lat2 = (coord2.lat * Math.PI) / 180;
    const deltaLat = ((coord2.lat - coord1.lat) * Math.PI) / 180;
    const deltaLng = ((coord2.lng - coord1.lng) * Math.PI) / 180;

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in meters
  }

  /**
   * Checks if a coordinate is within a certain radius (in meters) of a center coordinate.
   */
  isWithinGeofence(coords: GpsCoordinates, center: GpsCoordinates, radiusMeters: number): boolean {
    const distance = this.calculateDistance(coords, center);
    return distance <= radiusMeters;
  }

  /**
   * Validates if the GPS accuracy is acceptable.
   * Accuracy is typically in meters (lower is better).
   */
  validateGpsAccuracy(coords: GpsCoordinates, maxAccuracyMeters: number): void {
    if (coords.accuracy > maxAccuracyMeters) {
      throw new GpsAccuracyError(coords.accuracy, maxAccuracyMeters);
    }
  }

  /**
   * Rejects stale GPS readings. The mobile app must send `timestamp` set to the moment
   * the OS captured the fix — not the moment the request was sent. We compare against
   * server time with a configurable allowance.
   *
   * Defends against location-spoof attacks where a worker replays a saved coordinate
   * to claim presence at a site they're not at.
   */
  validateGpsFreshness(coords: GpsCoordinates, maxAgeSeconds: number, now: Date = new Date()): void {
    if (!coords.timestamp) return; // older payloads without timestamps fall back to accuracy-only validation
    const ageMs = now.getTime() - new Date(coords.timestamp).getTime();
    const ageSeconds = Math.max(0, Math.floor(ageMs / 1000));
    if (ageSeconds > maxAgeSeconds) {
      throw new StaleGpsReadingError(ageSeconds, maxAgeSeconds);
    }
  }

  /**
   * Check if a worker is allowed to perform a location-restricted action at a site.
   * Throws errors if accuracy is bad or if they are outside the geofence.
   */
  enforceSiteGeofence(
    workerLocation: GpsCoordinates, 
    siteLocation: GpsCoordinates, 
    radiusMeters: number, 
    maxAccuracyMeters: number = 100
  ): void {
    this.validateGpsAccuracy(workerLocation, maxAccuracyMeters);
    
    const distance = this.calculateDistance(workerLocation, siteLocation);
    if (distance > radiusMeters) {
      throw new GeofenceViolationError(distance, radiusMeters);
    }
  }
}
