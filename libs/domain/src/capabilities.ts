import { IndustryType } from './interfaces';

/**
 * Capability registry — the runtime feature switch for the whole platform.
 *
 * A tenant declares which capabilities are active via `TenantConfig.capabilities`.
 * Controllers gate access with `@RequiresCapability(...)` and the menu UI hides
 * disabled modules. Industry is only a *seed-time default* for the capability
 * set; the set itself is the source of truth at runtime so a hospital tenant
 * can also enable `fleet` without changing industry, and a pharma tenant can
 * add `nabh` if it operates an on-site clinic.
 */
export const CAPABILITY = {
  // Manufacturing
  OEE: 'oee',
  PREDICTIVE: 'predictive',
  IOT: 'iot',
  CALIBRATION: 'calibration',
  LOTO: 'loto',
  GMP: 'gmp',
  PRODUCTION_RUN: 'production_run',
  WAREHOUSE: 'warehouse',

  // Cross-vertical core
  WORK_ORDER: 'work_order',
  PREVENTIVE_MAINTENANCE: 'preventive_maintenance',
  WORK_REQUEST_PORTAL: 'work_request_portal',
  PROCEDURES: 'procedures',
  REPORTING: 'reporting',
  AUTOMATION: 'automation',
  FIELD_SERVICE: 'field_service',
  FLEET: 'fleet',
  OFFLINE_MODE: 'offline_mode',
  GPS_GEOFENCE: 'gps_geofence',

  // India regulatory / channels
  INDIA_REGULATORY: 'india_regulatory',
  WHATSAPP: 'whatsapp',
  TALLY: 'tally',
  UPI_RAZORPAY: 'upi_razorpay',
  GST_INVOICING: 'gst_invoicing',

  // Healthcare
  NABH: 'nabh',
  TJC: 'tjc',
  NABL: 'nabl',
  MEDICAL_EQUIPMENT: 'medical_equipment',
  AEM: 'aem',
  COLD_CHAIN: 'cold_chain',

  // Asset identification
  QR_SCAN: 'qr_scan',
  NFC_SCAN: 'nfc_scan',
  RFID_SCAN: 'rfid_scan',
  BARCODE_SCAN: 'barcode_scan',

  // Operational foundation (Phase 0)
  OPERATIONAL_TOPOLOGY: 'operational_topology',
  DEPENDENCY_GRAPH: 'dependency_graph',
  INCIDENT_COMMAND: 'incident_command',
  COMPLIANCE_EVIDENCE_GRAPH: 'compliance_evidence_graph',
  SOP_INTELLIGENCE: 'sop_intelligence',
  VENDOR_INTELLIGENCE: 'vendor_intelligence',
  RELIABILITY_DNA: 'reliability_dna',

  // AI governance + sovereignty
  AI_GOVERNANCE: 'ai_governance',
  SOVEREIGN_AI: 'sovereign_ai',

  // Strategic fold-ins (Phases 7, 8)
  ASSET_HEALTH: 'asset_health',
  OPERATIONAL_MEMORY: 'operational_memory',

  // EHS / Safety (Month 6)
  EHS: 'ehs',
} as const;

export type Capability = (typeof CAPABILITY)[keyof typeof CAPABILITY];

const CORE_CAPABILITIES: Capability[] = [
  CAPABILITY.WORK_ORDER,
  CAPABILITY.PREVENTIVE_MAINTENANCE,
  CAPABILITY.WORK_REQUEST_PORTAL,
  CAPABILITY.PROCEDURES,
  CAPABILITY.REPORTING,
  CAPABILITY.AUTOMATION,
  CAPABILITY.OFFLINE_MODE,
  CAPABILITY.QR_SCAN,
  // Universally-useful operational primitives — default-ON everywhere
  CAPABILITY.SOP_INTELLIGENCE,
  CAPABILITY.VENDOR_INTELLIGENCE,
  CAPABILITY.RELIABILITY_DNA,
  CAPABILITY.OPERATIONAL_MEMORY,
  // EHS is a statutory requirement for factories and hospitals in India
  CAPABILITY.EHS,
];

const INDIA_CHANNEL_CAPABILITIES: Capability[] = [
  CAPABILITY.WHATSAPP,
  CAPABILITY.TALLY,
  CAPABILITY.UPI_RAZORPAY,
  CAPABILITY.GST_INVOICING,
];

/**
 * Default capability set per industry. These are seeded on tenant onboarding
 * and can be overridden per-tenant. Do not branch business logic on industry —
 * always branch on capability.
 */
export const INDUSTRY_DEFAULT_CAPABILITIES: Record<IndustryType, Capability[]> = {
  [IndustryType.Pharma]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.OEE,
    CAPABILITY.CALIBRATION,
    CAPABILITY.LOTO,
    CAPABILITY.GMP,
    CAPABILITY.PRODUCTION_RUN,
    CAPABILITY.PREDICTIVE,
    CAPABILITY.IOT,
    CAPABILITY.WAREHOUSE,
    CAPABILITY.OPERATIONAL_TOPOLOGY,
    CAPABILITY.DEPENDENCY_GRAPH,
    CAPABILITY.INCIDENT_COMMAND,
    CAPABILITY.COMPLIANCE_EVIDENCE_GRAPH,
    CAPABILITY.ASSET_HEALTH,
    CAPABILITY.AI_GOVERNANCE,
  ],
  [IndustryType.Automotive]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.OEE,
    CAPABILITY.LOTO,
    CAPABILITY.PRODUCTION_RUN,
    CAPABILITY.PREDICTIVE,
    CAPABILITY.IOT,
    CAPABILITY.FLEET,
    CAPABILITY.WAREHOUSE,
    CAPABILITY.OPERATIONAL_TOPOLOGY,
    CAPABILITY.ASSET_HEALTH,
  ],
  [IndustryType.Textile]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.OEE,
    CAPABILITY.PRODUCTION_RUN,
    CAPABILITY.WAREHOUSE,
  ],
  [IndustryType.FoodProcessing]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.OEE,
    CAPABILITY.CALIBRATION,
    CAPABILITY.PRODUCTION_RUN,
    CAPABILITY.COLD_CHAIN,
    CAPABILITY.WAREHOUSE,
    CAPABILITY.OPERATIONAL_TOPOLOGY,
    CAPABILITY.COMPLIANCE_EVIDENCE_GRAPH,
    CAPABILITY.ASSET_HEALTH,
  ],
  [IndustryType.Hotel]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.FIELD_SERVICE,
  ],
  [IndustryType.Hospital]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.NABH,
    CAPABILITY.MEDICAL_EQUIPMENT,
    CAPABILITY.AEM,
    CAPABILITY.CALIBRATION,
    CAPABILITY.COLD_CHAIN,
    CAPABILITY.NFC_SCAN,
    CAPABILITY.RFID_SCAN,
    CAPABILITY.BARCODE_SCAN,
    CAPABILITY.FIELD_SERVICE,
    CAPABILITY.OPERATIONAL_TOPOLOGY,
    CAPABILITY.DEPENDENCY_GRAPH,
    CAPABILITY.INCIDENT_COMMAND,
    CAPABILITY.COMPLIANCE_EVIDENCE_GRAPH,
    CAPABILITY.ASSET_HEALTH,
    CAPABILITY.AI_GOVERNANCE,
  ],
  [IndustryType.FacilityManagement]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.FIELD_SERVICE,
    CAPABILITY.IOT,
  ],
  [IndustryType.Logistics]: [
    ...CORE_CAPABILITIES,
    CAPABILITY.FLEET,
    CAPABILITY.FIELD_SERVICE,
    CAPABILITY.GPS_GEOFENCE,
    CAPABILITY.OPERATIONAL_TOPOLOGY,
  ],
  [IndustryType.General]: [...CORE_CAPABILITIES, CAPABILITY.WAREHOUSE],
};

const ALL_CAPABILITIES: Capability[] = Object.values(CAPABILITY);
const CAPABILITY_SET: ReadonlySet<string> = new Set<string>(ALL_CAPABILITIES);

export function isKnownCapability(value: string): value is Capability {
  return CAPABILITY_SET.has(value);
}

/**
 * Resolve the capability set for a tenant from its industry + country + overrides.
 * Country adds channel capabilities (WhatsApp/Tally/UPI/GST for IN).
 * `overrides` is the tenant-stored array — if present it replaces the default
 * entirely (admins have explicit control).
 */
export function resolveCapabilities(args: {
  industry: IndustryType;
  country?: string;
  overrides?: string[] | null;
}): Capability[] {
  if (args.overrides && args.overrides.length > 0) {
    const filtered = args.overrides.filter(isKnownCapability);
    return Array.from(new Set(filtered));
  }

  const base = INDUSTRY_DEFAULT_CAPABILITIES[args.industry] ?? CORE_CAPABILITIES;
  const country = (args.country ?? '').trim().toUpperCase();
  const isIndia = country === 'IN' || country === 'IND' || country === 'INDIA';

  const channels = isIndia ? INDIA_CHANNEL_CAPABILITIES : [];
  const regulatory: Capability[] = isIndia ? [CAPABILITY.INDIA_REGULATORY] : [];

  return Array.from(new Set<Capability>([...base, ...channels, ...regulatory]));
}

/**
 * Convenience guard for application code: "does this tenant have capability X?"
 * Equivalent to `tenantConfig.capabilities.includes(cap)` with a typed signature.
 */
export function hasCapability(tenantCapabilities: string[] | undefined, cap: Capability): boolean {
  if (!tenantCapabilities || tenantCapabilities.length === 0) return false;
  return tenantCapabilities.includes(cap);
}

/**
 * Back-compat bridge: derive legacy boolean flags from the capability set.
 * Used during the migration where existing services still read the booleans.
 */
export function deriveLegacyFlags(capabilities: string[] | undefined): {
  enableOee: boolean;
  enableCalibration: boolean;
  enableLoto: boolean;
  enableOfflineMode: boolean;
  enforceGpsGeofence: boolean;
} {
  const caps = capabilities ?? [];
  return {
    enableOee: caps.includes(CAPABILITY.OEE),
    enableCalibration: caps.includes(CAPABILITY.CALIBRATION),
    enableLoto: caps.includes(CAPABILITY.LOTO),
    enableOfflineMode: caps.includes(CAPABILITY.OFFLINE_MODE),
    enforceGpsGeofence: caps.includes(CAPABILITY.GPS_GEOFENCE),
  };
}

/**
 * Forward bridge: derive a capability set from the legacy boolean flags.
 * Used by the data migration to backfill existing tenants safely.
 */
export function capabilitiesFromLegacyFlags(flags: {
  industryType: IndustryType;
  country?: string;
  enableOee?: boolean;
  enableCalibration?: boolean;
  enableLoto?: boolean;
  enableOfflineMode?: boolean;
  enforceGpsGeofence?: boolean;
}): Capability[] {
  const base = new Set<Capability>(
    resolveCapabilities({ industry: flags.industryType, country: flags.country })
  );

  if (flags.enableOee) base.add(CAPABILITY.OEE);
  else base.delete(CAPABILITY.OEE);

  if (flags.enableCalibration) base.add(CAPABILITY.CALIBRATION);
  else base.delete(CAPABILITY.CALIBRATION);

  if (flags.enableLoto) base.add(CAPABILITY.LOTO);
  else base.delete(CAPABILITY.LOTO);

  if (flags.enableOfflineMode === false) base.delete(CAPABILITY.OFFLINE_MODE);
  else base.add(CAPABILITY.OFFLINE_MODE);

  if (flags.enforceGpsGeofence) base.add(CAPABILITY.GPS_GEOFENCE);
  else base.delete(CAPABILITY.GPS_GEOFENCE);

  return Array.from(base);
}
