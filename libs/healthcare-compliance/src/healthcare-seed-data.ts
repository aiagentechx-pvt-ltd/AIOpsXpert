/**
 * Pure seed-data definitions for the Healthcare / Hospital vertical.
 *
 * No NestJS, no TypeORM, no IO. These are plain data objects consumed by
 * `TenantOnboardingService.seedHealthcare()`. All IDs are placeholders ('');
 * the onboarding service injects real UUIDs at seed time.
 *
 * Design rationale:
 *   - BMET/HTM are Designations + Skills + AssignmentRules — NOT new RoleType enums.
 *   - The existing AssignmentEngine (libs/assignment) is fully data-driven. Adding
 *     these rows routes medical-equipment WOs to BMET techs with zero engine changes.
 *   - Manufacturing designations (Mechanic, Electrician, Welder) remain unaffected.
 */

import {
  AssignmentStrategyType,
  DesignationTier,
  IndustryType,
  RoleType,
  WorkOrderPriority,
} from '@aiopsxpert/domain';

// ─── Designation seed data ───────────────────────────────────────────────────

export interface DesignationSeed {
  name: string;
  code: string;
  tier: DesignationTier;
  defaultRoleTypes: RoleType[];
}

export const HEALTHCARE_DESIGNATIONS: DesignationSeed[] = [
  {
    name: 'Biomedical Equipment Technician',
    code: 'HC-BMET',
    tier: DesignationTier.Field,
    defaultRoleTypes: [RoleType.Executor],
  },
  {
    name: 'Senior BMET',
    code: 'HC-BMET-SR',
    tier: DesignationTier.Senior,
    defaultRoleTypes: [RoleType.Executor, RoleType.Raiser],
  },
  {
    name: 'HTM Manager',
    code: 'HC-HTM-MGR',
    tier: DesignationTier.Management,
    defaultRoleTypes: [RoleType.Planner, RoleType.Approver, RoleType.Viewer],
  },
  {
    name: 'Clinical Engineer',
    code: 'HC-CLIN-ENG',
    tier: DesignationTier.Senior,
    defaultRoleTypes: [RoleType.Executor, RoleType.Raiser, RoleType.Planner],
  },
  {
    name: 'Healthcare Facilities Engineer',
    code: 'HC-FAC-ENG',
    tier: DesignationTier.Field,
    defaultRoleTypes: [RoleType.Executor],
  },
  {
    name: 'Infection Control Liaison',
    code: 'HC-INFCTRL',
    tier: DesignationTier.Senior,
    defaultRoleTypes: [RoleType.Raiser, RoleType.Approver],
  },
];

// ─── Skill seed data ─────────────────────────────────────────────────────────

export interface SkillSeed {
  name: string;
  code: string;
  category: 'technical' | 'safety' | 'certification' | 'general';
}

export const HEALTHCARE_SKILLS: SkillSeed[] = [
  { name: 'Ventilator Servicing', code: 'SK-VENT', category: 'technical' },
  { name: 'Patient Monitor Servicing', code: 'SK-PMON', category: 'technical' },
  { name: 'Infusion Pump Calibration', code: 'SK-INFP', category: 'technical' },
  { name: 'ECMO Servicing', code: 'SK-ECMO', category: 'technical' },
  { name: 'Defibrillator Testing', code: 'SK-DEFI', category: 'technical' },
  { name: 'Anesthesia Machine Servicing', code: 'SK-ANES', category: 'technical' },
  { name: 'MRI Preventive Maintenance', code: 'SK-IMG-MRI', category: 'technical' },
  { name: 'CT Preventive Maintenance', code: 'SK-IMG-CT', category: 'technical' },
  { name: 'Ultrasound Servicing & Probe Care', code: 'SK-IMG-USG', category: 'technical' },
  { name: 'X-Ray Tube & Generator Servicing', code: 'SK-IMG-XRAY', category: 'technical' },
  { name: 'ECG/EKG Servicing & Calibration', code: 'SK-ECG', category: 'technical' },
  { name: 'Lab Analyser Servicing', code: 'SK-LAB', category: 'technical' },
  { name: 'Sterilizer & Autoclave Validation', code: 'SK-STERIL', category: 'technical' },
  { name: 'FDA UDI Audit', code: 'SK-FDA-UDI', category: 'certification' },
  { name: 'NABH Compliance Audit', code: 'SK-NABH-AUDIT', category: 'certification' },
  { name: 'AEM Risk Assessment', code: 'SK-AEM', category: 'certification' },
  {
    name: 'Radiation Safety (AERB / BARC India, NRC US)',
    code: 'SK-RADIATION-SAFETY',
    category: 'safety',
  },
];

// ─── Asset category seed data ────────────────────────────────────────────────

export interface AssetCategorySeed {
  name: string;
  criticalityDefault: WorkOrderPriority;
  /** Skill code of the MANDATORY skill (proficiency ≥ 3 required). Null for categories with no skill gate. */
  mandatorySkillCode: string | null;
  /** Optional skill codes (proficiency ≥ 2 accepted). */
  optionalSkillCodes: string[];
}

export const HEALTHCARE_ASSET_CATEGORIES: AssetCategorySeed[] = [
  {
    name: 'Ventilator',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: 'SK-VENT',
    optionalSkillCodes: ['SK-PMON'],
  },
  {
    name: 'Patient Monitor',
    criticalityDefault: WorkOrderPriority.High,
    mandatorySkillCode: 'SK-PMON',
    optionalSkillCodes: [],
  },
  {
    name: 'Infusion Pump',
    criticalityDefault: WorkOrderPriority.High,
    mandatorySkillCode: 'SK-INFP',
    optionalSkillCodes: [],
  },
  {
    name: 'ECMO',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: 'SK-ECMO',
    optionalSkillCodes: ['SK-VENT', 'SK-PMON'],
  },
  {
    name: 'Defibrillator',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: 'SK-DEFI',
    optionalSkillCodes: ['SK-ECG'],
  },
  {
    name: 'Anesthesia Machine',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: 'SK-ANES',
    optionalSkillCodes: ['SK-VENT'],
  },
  {
    name: 'MRI Scanner',
    criticalityDefault: WorkOrderPriority.High,
    mandatorySkillCode: 'SK-IMG-MRI',
    optionalSkillCodes: ['SK-RADIATION-SAFETY'],
  },
  {
    name: 'CT Scanner',
    criticalityDefault: WorkOrderPriority.High,
    mandatorySkillCode: 'SK-IMG-CT',
    optionalSkillCodes: ['SK-RADIATION-SAFETY'],
  },
  {
    name: 'Ultrasound Machine',
    criticalityDefault: WorkOrderPriority.Medium,
    mandatorySkillCode: 'SK-IMG-USG',
    optionalSkillCodes: [],
  },
  {
    name: 'X-Ray Machine',
    criticalityDefault: WorkOrderPriority.High,
    mandatorySkillCode: 'SK-IMG-XRAY',
    optionalSkillCodes: ['SK-RADIATION-SAFETY'],
  },
  {
    name: 'ECG / EKG Machine',
    criticalityDefault: WorkOrderPriority.Medium,
    mandatorySkillCode: 'SK-ECG',
    optionalSkillCodes: ['SK-PMON'],
  },
  {
    name: 'Lab Analyser',
    criticalityDefault: WorkOrderPriority.Medium,
    mandatorySkillCode: 'SK-LAB',
    optionalSkillCodes: [],
  },
  {
    name: 'Sterilizer / Autoclave',
    criticalityDefault: WorkOrderPriority.High,
    mandatorySkillCode: 'SK-STERIL',
    optionalSkillCodes: [],
  },
  {
    name: 'Surgical Light',
    criticalityDefault: WorkOrderPriority.Medium,
    mandatorySkillCode: null,
    optionalSkillCodes: [],
  },
  {
    name: 'Surgical Table',
    criticalityDefault: WorkOrderPriority.Medium,
    mandatorySkillCode: null,
    optionalSkillCodes: [],
  },
  {
    name: 'Hospital HVAC — Isolation Room',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: null,
    optionalSkillCodes: [],
  },
  {
    name: 'Medical Gas Pipeline',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: null,
    optionalSkillCodes: [],
  },
  {
    name: 'Pharmacy Refrigerator',
    criticalityDefault: WorkOrderPriority.Critical,
    mandatorySkillCode: null,
    optionalSkillCodes: ['SK-NABH-AUDIT'],
  },
];

// ─── Calibration schedule seeds ──────────────────────────────────────────────

export interface CalibrationTemplateSeed {
  assetCategoryName: string;
  calibrationType: string;
  intervalMonths: number;
  intervalType: 'months';
  standard: string;
  requiredSkillCode: string | null;
  notes: string;
}

/** Onboarding does not save these: a calibration schedule needs an asset, and a new hospital has none. */
export const HEALTHCARE_CALIBRATION_TEMPLATES: CalibrationTemplateSeed[] = [
  {
    assetCategoryName: 'Ventilator',
    calibrationType: 'O2 sensor + flow sensor + pressure transducer calibration',
    intervalMonths: 6,
    intervalType: 'months',
    standard: 'Manufacturer SOP + AAMI 2E20 + NABH COP §2.1',
    requiredSkillCode: 'SK-VENT',
    notes: 'Tidal-volume deviation ≤5% at 500 mL test lung. O2 sensor reference gas required.',
  },
  {
    assetCategoryName: 'Patient Monitor',
    calibrationType: 'SpO2 + ECG amplifier + NIBP cuff + temp probe calibration',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'AAMI EC53 + IEC 60601-2-27 + NABH COP §2.3',
    requiredSkillCode: 'SK-PMON',
    notes: 'SpO2 ≤2% deviation; NIBP ±5 mmHg; ECG amplitude ±10%. Use calibrated patient simulator.',
  },
  {
    assetCategoryName: 'Infusion Pump',
    calibrationType: 'Flow-rate volumetric verification (5, 50, 250 mL/h)',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'IEC 60601-2-24 + NABH MOM §4 + CDSCO India',
    requiredSkillCode: 'SK-INFP',
    notes: 'Gravimetric method. Acceptable deviation ±5% at rates ≥5 mL/h. Syringe pump tested separately.',
  },
  {
    assetCategoryName: 'ECMO',
    calibrationType: 'Pump flow + oxygenator pressure + sensor calibration',
    intervalMonths: 6,
    intervalType: 'months',
    standard: 'Manufacturer SOP + ELSO Guidelines + NABH COP §2.4',
    requiredSkillCode: 'SK-ECMO',
    notes: 'Compare pump console against calibrated ultrasonic flow probe. ΔP must be within OEM spec.',
  },
  {
    assetCategoryName: 'Defibrillator',
    calibrationType: 'Energy output (Joules) at 50J, 150J, 360J + ECG sense verification',
    intervalMonths: 3,
    intervalType: 'months',
    standard: 'AAMI DF80 + NABH COP §5.1 (quarterly mandate)',
    requiredSkillCode: 'SK-DEFI',
    notes: 'NABH requires quarterly — do not extend to 6 months. AED models: verify shock advisory accuracy.',
  },
  {
    assetCategoryName: 'Anesthesia Machine',
    calibrationType: 'Vaporiser concentration + flow-meter linearity + agent monitor calibration',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'ISO 80601-2-13 + NABH COP §8 + Manufacturer annual SOP',
    requiredSkillCode: 'SK-ANES',
    notes: 'Gas analyser for Sevoflurane, Desflurane, Isoflurane. Actual concentration ±0.2 vol% of dial.',
  },
  {
    assetCategoryName: 'MRI Scanner',
    calibrationType: 'Gradient + RF coil + phantom image uniformity + SNR',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'ACR MRI Phantom Guidelines + AERB/SC/MED-3 §4.2',
    requiredSkillCode: 'SK-IMG-MRI',
    notes: 'Daily QA by MRT; full annual calibration by BMET with radiation-safety qualification. Field-strength drift log required.',
  },
  {
    assetCategoryName: 'CT Scanner',
    calibrationType: 'kVp accuracy + tube output (mAs) + CTDI + slice thickness',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'AERB/SC/MED-2 §5.1 + IEC 61223-3-5',
    requiredSkillCode: 'SK-IMG-CT',
    notes: 'Daily CT number (HU) water phantom by radiographer. Full annual by BMET with AERB authorisation.',
  },
  {
    assetCategoryName: 'Ultrasound Machine',
    calibrationType: 'Image quality phantom + probe element check + depth penetration',
    intervalMonths: 6,
    intervalType: 'months',
    standard: 'AIUM Ultrasound Phantom Guidance + IEC 61391-1',
    requiredSkillCode: 'SK-IMG-USG',
    notes: 'Transducer probe element dropouts ≤5%. Axial resolution measured at 1 cm, 5 cm, 10 cm depths.',
  },
  {
    assetCategoryName: 'X-Ray Machine',
    calibrationType: 'kVp + tube output + collimation + timer linearity',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'AERB/SC/MED-2 §4.1 + NCRP Report 99 + after every tube replacement',
    requiredSkillCode: 'SK-IMG-XRAY',
    notes: 'Additional survey required after tube replacement regardless of schedule interval. AERB licence required for operator.',
  },
  {
    assetCategoryName: 'ECG / EKG Machine',
    calibrationType: 'Signal calibration (1 mV/10 mm) + lead continuity + frequency response',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'AAMI EC11 + NABH COP §2.3',
    requiredSkillCode: 'SK-ECG',
    notes: '12-lead ECG machine tested with calibrated ECG simulator. Holter monitors on separate 6-month schedule.',
  },
  {
    assetCategoryName: 'Lab Analyser',
    calibrationType: 'Per-analyte calibration with certified reference materials + QC samples',
    intervalMonths: 6,
    intervalType: 'months',
    standard: 'NABL + ISO 15189 + Manufacturer SOP (weekly internal QC)',
    requiredSkillCode: 'SK-LAB',
    notes: 'Full external calibration 6-monthly. Internal QC (Westgard rules) run every operating session.',
  },
  {
    assetCategoryName: 'Sterilizer / Autoclave',
    calibrationType: 'Temperature + pressure + Bowie-Dick + biological indicator',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'EN 285 + NABH HIC §4 (monthly BI; annual full)',
    requiredSkillCode: 'SK-STERIL',
    notes: 'Biological indicator (Geobacillus stearothermophilus) run monthly. Bowie-Dick daily. Annual thermometric validation.',
  },
  {
    assetCategoryName: 'Pharmacy Refrigerator',
    calibrationType: 'Temperature mapping + sensor verification + alarm test',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'NABH MOM §4 + WHO PQS E003 + Cold Chain Management SOP',
    requiredSkillCode: 'SK-LAB',
    notes: 'Continuous logger data reviewed monthly. Annual full temperature mapping with calibrated probes at 9 points.',
  },
  {
    assetCategoryName: 'Medical Gas Pipeline',
    calibrationType: 'Pressure + purity (O2, N2O, vacuum, medical air)',
    intervalMonths: 12,
    intervalType: 'months',
    standard: 'HTM 02-01 + NABH FMS §5 + NFPA 99 (India: BIS IS 7472)',
    requiredSkillCode: null,
    notes: 'O2 purity ≥99.5% by paramagnetic analyser. Gas-specific fittings verified to prevent wrong-gas connections.',
  },
];

// ─── Assignment rule seeds ───────────────────────────────────────────────────

export interface AssignmentRuleSeed {
  name: string;
  priority: number;
  conditions: {
    assetCategoryNames?: string[];
    workOrderPriorities?: WorkOrderPriority[];
  };
  strategy: {
    type: AssignmentStrategyType;
    requireAllMandatorySkills: boolean;
    preferHigherProficiency: boolean;
    allowCrossSkill: boolean;
    maxConcurrentTasks: number;
    autoAssign: boolean;
  };
}

/** Critical medical equipment: only techs with ALL mandatory skills, no concurrency, no cross-skill. */
export const HEALTHCARE_ASSIGNMENT_RULES: AssignmentRuleSeed[] = [
  {
    name: 'Critical Medical Equipment — Mandatory Skill Match',
    priority: 1,
    conditions: {
      assetCategoryNames: [
        'Ventilator',
        'ECMO',
        'Defibrillator',
        'Anesthesia Machine',
        'Medical Gas Pipeline',
        'Hospital HVAC — Isolation Room',
      ],
      workOrderPriorities: [WorkOrderPriority.Critical],
    },
    strategy: {
      type: AssignmentStrategyType.SkillMatch,
      requireAllMandatorySkills: true,
      preferHigherProficiency: true,
      allowCrossSkill: false,
      maxConcurrentTasks: 1,
      autoAssign: true,
    },
  },
  {
    name: 'Medical Equipment Standard — Skill Match with Least-Loaded Tiebreak',
    priority: 2,
    conditions: {
      assetCategoryNames: [
        'Patient Monitor',
        'Infusion Pump',
        'MRI Scanner',
        'CT Scanner',
        'Ultrasound Machine',
        'X-Ray Machine',
        'ECG / EKG Machine',
        'Lab Analyser',
        'Sterilizer / Autoclave',
        'Surgical Light',
        'Surgical Table',
        'Pharmacy Refrigerator',
      ],
    },
    strategy: {
      type: AssignmentStrategyType.SkillMatch,
      requireAllMandatorySkills: true,
      preferHigherProficiency: false,
      allowCrossSkill: false,
      maxConcurrentTasks: 3,
      autoAssign: true,
    },
  },
];

// ─── Default industry type for healthcare ────────────────────────────────────

export const HEALTHCARE_INDUSTRY_TYPE = IndustryType.Hospital;
