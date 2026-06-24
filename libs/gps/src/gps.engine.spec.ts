import { describe, it, expect, beforeEach } from 'vitest';
import {
  GpsEngine,
  GeofenceViolationError,
  GpsAccuracyError,
  StaleGpsReadingError,
  classifyGpsAccuracy,
} from './index';
import { GpsCoordinates } from '@aiopsxpert/domain';

describe('GpsEngine', () => {
  let engine: GpsEngine;

  beforeEach(() => {
    engine = new GpsEngine();
  });

  const nyc: GpsCoordinates = { lat: 40.7128, lng: -74.0060, accuracy: 10, timestamp: new Date() };
  const jerseyCity: GpsCoordinates = { lat: 40.7178, lng: -74.0431, accuracy: 10, timestamp: new Date() }; // ~3.1 km away
  const closeToNyc: GpsCoordinates = { lat: 40.7129, lng: -74.0061, accuracy: 10, timestamp: new Date() }; // ~14 meters away

  describe('calculateDistance', () => {
    it('should return 0 for identical coordinates', () => {
      const distance = engine.calculateDistance(nyc, nyc);
      expect(distance).toBe(0);
    });

    it('should calculate accurate distance in meters', () => {
      const distance = engine.calculateDistance(nyc, jerseyCity);
      // Expected distance is roughly 3180 meters
      expect(distance).toBeGreaterThan(3100);
      expect(distance).toBeLessThan(3200);
    });
  });

  describe('isWithinGeofence', () => {
    it('should return true if within radius', () => {
      expect(engine.isWithinGeofence(closeToNyc, nyc, 50)).toBe(true);
    });

    it('should return false if outside radius', () => {
      expect(engine.isWithinGeofence(jerseyCity, nyc, 1000)).toBe(false);
    });
  });

  describe('validateGpsAccuracy', () => {
    it('should not throw if accuracy is good', () => {
      expect(() => engine.validateGpsAccuracy({ ...nyc, accuracy: 5 }, 10)).not.toThrow();
    });

    it('should throw if accuracy is bad', () => {
      expect(() => engine.validateGpsAccuracy({ ...nyc, accuracy: 50 }, 10)).toThrow(GpsAccuracyError);
    });
  });

  describe('enforceSiteGeofence', () => {
    it('should pass if accuracy is good and inside geofence', () => {
      expect(() => engine.enforceSiteGeofence(closeToNyc, nyc, 50, 20)).not.toThrow();
    });

    it('should throw GpsAccuracyError if accuracy is bad', () => {
      const badGps = { ...closeToNyc, accuracy: 150 };
      expect(() => engine.enforceSiteGeofence(badGps, nyc, 50, 100)).toThrow(GpsAccuracyError);
    });

    it('should throw GeofenceViolationError if outside radius', () => {
      expect(() => engine.enforceSiteGeofence(jerseyCity, nyc, 500, 20)).toThrow(GeofenceViolationError);
    });
  });

  describe('validateGpsFreshness', () => {
    it('accepts a recent fix', () => {
      const now = new Date('2026-05-20T12:00:00Z');
      const coords: GpsCoordinates = { ...nyc, timestamp: new Date('2026-05-20T11:59:30Z') };
      expect(() => engine.validateGpsFreshness(coords, 60, now)).not.toThrow();
    });

    it('rejects a stale fix beyond the max age', () => {
      const now = new Date('2026-05-20T12:00:00Z');
      const coords: GpsCoordinates = { ...nyc, timestamp: new Date('2026-05-20T11:00:00Z') };
      expect(() => engine.validateGpsFreshness(coords, 60, now)).toThrow(StaleGpsReadingError);
    });

    it('skips the check when timestamp is missing (legacy clients)', () => {
      const coords = { lat: 1, lng: 1, accuracy: 5 } as GpsCoordinates;
      expect(() => engine.validateGpsFreshness(coords, 60, new Date())).not.toThrow();
    });
  });

  describe('classifyGpsAccuracy', () => {
    it.each([
      [5, 'high'],
      [15, 'medium'],
      [50, 'low'],
      [200, 'poor'],
    ])('classifies %sm as %s', (accuracy, band) => {
      expect(classifyGpsAccuracy({ ...nyc, accuracy })).toBe(band);
    });
  });
});
