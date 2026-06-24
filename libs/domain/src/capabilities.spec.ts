import {
  CAPABILITY,
  capabilitiesFromLegacyFlags,
  deriveLegacyFlags,
  hasCapability,
  INDUSTRY_DEFAULT_CAPABILITIES,
  isKnownCapability,
  resolveCapabilities,
} from './capabilities';
import { IndustryType } from './interfaces';

describe('capabilities registry', () => {
  describe('resolveCapabilities', () => {
    it('returns core + manufacturing capabilities for a Pharma tenant', () => {
      const result = resolveCapabilities({ industry: IndustryType.Pharma });
      expect(result).toContain(CAPABILITY.WORK_ORDER);
      expect(result).toContain(CAPABILITY.OEE);
      expect(result).toContain(CAPABILITY.CALIBRATION);
      expect(result).toContain(CAPABILITY.GMP);
      expect(result).not.toContain(CAPABILITY.NABH);
      expect(result).not.toContain(CAPABILITY.MEDICAL_EQUIPMENT);
    });

    it('returns healthcare capabilities for a Hospital tenant', () => {
      const result = resolveCapabilities({ industry: IndustryType.Hospital });
      expect(result).toContain(CAPABILITY.NABH);
      expect(result).toContain(CAPABILITY.MEDICAL_EQUIPMENT);
      expect(result).toContain(CAPABILITY.AEM);
      expect(result).toContain(CAPABILITY.RFID_SCAN);
      expect(result).toContain(CAPABILITY.NFC_SCAN);
      expect(result).toContain(CAPABILITY.OPERATIONAL_TOPOLOGY);
      expect(result).toContain(CAPABILITY.DEPENDENCY_GRAPH);
      expect(result).toContain(CAPABILITY.INCIDENT_COMMAND);
      expect(result).toContain(CAPABILITY.COMPLIANCE_EVIDENCE_GRAPH);
      expect(result).toContain(CAPABILITY.ASSET_HEALTH);
      expect(result).toContain(CAPABILITY.AI_GOVERNANCE);
      expect(result).not.toContain(CAPABILITY.OEE);
      expect(result).not.toContain(CAPABILITY.GMP);
    });

    it('every industry default includes universal operational primitives', () => {
      const universals: ReadonlyArray<typeof CAPABILITY[keyof typeof CAPABILITY]> = [
        CAPABILITY.SOP_INTELLIGENCE,
        CAPABILITY.VENDOR_INTELLIGENCE,
        CAPABILITY.RELIABILITY_DNA,
        CAPABILITY.OPERATIONAL_MEMORY,
      ];
      for (const industry of [
        IndustryType.Pharma,
        IndustryType.Automotive,
        IndustryType.Hospital,
        IndustryType.FoodProcessing,
        IndustryType.Logistics,
        IndustryType.General,
      ]) {
        const caps = resolveCapabilities({ industry });
        for (const u of universals) {
          expect(caps).toContain(u);
        }
      }
    });

    it('SOVEREIGN_AI is opt-in (never in defaults)', () => {
      for (const industry of [
        IndustryType.Pharma,
        IndustryType.Automotive,
        IndustryType.Hospital,
        IndustryType.General,
      ]) {
        expect(resolveCapabilities({ industry })).not.toContain(CAPABILITY.SOVEREIGN_AI);
      }
    });

    it('appends Indian channel capabilities when country=IN', () => {
      const result = resolveCapabilities({
        industry: IndustryType.Hospital,
        country: 'IN',
      });
      expect(result).toContain(CAPABILITY.WHATSAPP);
      expect(result).toContain(CAPABILITY.TALLY);
      expect(result).toContain(CAPABILITY.UPI_RAZORPAY);
      expect(result).toContain(CAPABILITY.GST_INVOICING);
      expect(result).toContain(CAPABILITY.INDIA_REGULATORY);
    });

    it('does NOT add Indian channels for non-IN country', () => {
      const result = resolveCapabilities({
        industry: IndustryType.Hospital,
        country: 'US',
      });
      expect(result).not.toContain(CAPABILITY.WHATSAPP);
      expect(result).not.toContain(CAPABILITY.TALLY);
      expect(result).not.toContain(CAPABILITY.INDIA_REGULATORY);
    });

    it('honours explicit overrides when provided', () => {
      const result = resolveCapabilities({
        industry: IndustryType.Automotive,
        overrides: [CAPABILITY.WORK_ORDER, CAPABILITY.NABH],
      });
      expect(result).toEqual(expect.arrayContaining([CAPABILITY.WORK_ORDER, CAPABILITY.NABH]));
      expect(result).not.toContain(CAPABILITY.OEE);
    });

    it('filters unknown strings out of overrides', () => {
      const result = resolveCapabilities({
        industry: IndustryType.General,
        overrides: ['oee', 'unknown_feature', 'work_order'],
      });
      expect(result).toEqual(expect.arrayContaining([CAPABILITY.OEE, CAPABILITY.WORK_ORDER]));
      expect(result).not.toContain('unknown_feature' as any);
    });

    it('returns no duplicates', () => {
      const result = resolveCapabilities({
        industry: IndustryType.Pharma,
        country: 'IN',
      });
      const unique = new Set(result);
      expect(result.length).toBe(unique.size);
    });
  });

  describe('manufacturing tenants are not exposed to healthcare modules', () => {
    it('Pharma defaults do not include any healthcare capability', () => {
      const pharma = INDUSTRY_DEFAULT_CAPABILITIES[IndustryType.Pharma];
      expect(pharma).not.toContain(CAPABILITY.NABH);
      expect(pharma).not.toContain(CAPABILITY.TJC);
      expect(pharma).not.toContain(CAPABILITY.MEDICAL_EQUIPMENT);
      expect(pharma).not.toContain(CAPABILITY.AEM);
    });

    it('Automotive defaults do not include any healthcare capability', () => {
      const automotive = INDUSTRY_DEFAULT_CAPABILITIES[IndustryType.Automotive];
      expect(automotive).not.toContain(CAPABILITY.NABH);
      expect(automotive).not.toContain(CAPABILITY.MEDICAL_EQUIPMENT);
      expect(automotive).not.toContain(CAPABILITY.AEM);
    });

    it('Hospital defaults do not include OEE or GMP', () => {
      const hospital = INDUSTRY_DEFAULT_CAPABILITIES[IndustryType.Hospital];
      expect(hospital).not.toContain(CAPABILITY.OEE);
      expect(hospital).not.toContain(CAPABILITY.GMP);
      expect(hospital).not.toContain(CAPABILITY.PRODUCTION_RUN);
    });
  });

  describe('hasCapability', () => {
    it('returns true when capability is present', () => {
      expect(hasCapability([CAPABILITY.OEE, CAPABILITY.WORK_ORDER], CAPABILITY.OEE)).toBe(true);
    });
    it('returns false when capability is absent', () => {
      expect(hasCapability([CAPABILITY.WORK_ORDER], CAPABILITY.OEE)).toBe(false);
    });
    it('returns false on empty / undefined input', () => {
      expect(hasCapability([], CAPABILITY.OEE)).toBe(false);
      expect(hasCapability(undefined, CAPABILITY.OEE)).toBe(false);
    });
  });

  describe('legacy flag bridge', () => {
    it('derives legacy booleans from a capability list', () => {
      const flags = deriveLegacyFlags([CAPABILITY.OEE, CAPABILITY.CALIBRATION, CAPABILITY.OFFLINE_MODE]);
      expect(flags.enableOee).toBe(true);
      expect(flags.enableCalibration).toBe(true);
      expect(flags.enableOfflineMode).toBe(true);
      expect(flags.enableLoto).toBe(false);
      expect(flags.enforceGpsGeofence).toBe(false);
    });

    it('round-trips: legacy booleans → capabilities → legacy booleans (Pharma + IN)', () => {
      const capabilities = capabilitiesFromLegacyFlags({
        industryType: IndustryType.Pharma,
        country: 'IN',
        enableOee: true,
        enableCalibration: true,
        enableLoto: true,
        enableOfflineMode: true,
        enforceGpsGeofence: false,
      });
      const flags = deriveLegacyFlags(capabilities);
      expect(flags.enableOee).toBe(true);
      expect(flags.enableCalibration).toBe(true);
      expect(flags.enableLoto).toBe(true);
      expect(flags.enableOfflineMode).toBe(true);
      expect(flags.enforceGpsGeofence).toBe(false);
    });

    it('Hospital + US backfill produces NABH + medical_equipment without OEE', () => {
      const capabilities = capabilitiesFromLegacyFlags({
        industryType: IndustryType.Hospital,
        country: 'US',
        enableCalibration: true,
        enableOfflineMode: true,
      });
      expect(capabilities).toContain(CAPABILITY.NABH);
      expect(capabilities).toContain(CAPABILITY.MEDICAL_EQUIPMENT);
      expect(capabilities).toContain(CAPABILITY.CALIBRATION);
      expect(capabilities).not.toContain(CAPABILITY.OEE);
      expect(capabilities).not.toContain(CAPABILITY.WHATSAPP);
    });
  });

  describe('isKnownCapability', () => {
    it('accepts registered strings', () => {
      expect(isKnownCapability('oee')).toBe(true);
      expect(isKnownCapability('nabh')).toBe(true);
    });
    it('rejects unknown strings', () => {
      expect(isKnownCapability('not_a_real_capability')).toBe(false);
      expect(isKnownCapability('')).toBe(false);
    });
  });
});
