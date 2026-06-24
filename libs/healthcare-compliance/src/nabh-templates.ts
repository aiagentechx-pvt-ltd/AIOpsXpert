import { ChecklistTemplate, TaskTemplate } from '@aiopsxpert/domain';

/**
 * Pre-built NABH (National Accreditation Board for Hospitals & Healthcare Providers)
 * checklist templates for Indian hospital tenants.
 *
 * Seeded automatically by the tenant-onboarding service when the tenant's `industry`
 * is Hospital and `capabilities` includes `nabh`. Each template covers one NABH
 * chapter chapter so a Biomedical Equipment / HTM team has audit-ready task lists
 * from day one.
 *
 * Sources:
 *   - NABH 5th Edition Standards (2020, India)
 *   - AAC — Access, Assessment and Continuity of Care
 *   - COP — Care of Patients (critical equipment readiness + life-support checks)
 *   - MOM — Management of Medications (pharmacy refrigeration, cold chain)
 *   - HIC — Hospital Infection Control (sterilizer, autoclave, decontamination)
 *   - FMS — Facility Management & Safety (fire, medical gas, generator)
 *
 * Template notes carry the NABH §<chapter>.<standard>.<criterion> reference so
 * an accreditation surveyor can cross-check directly. Templates are read-only
 * after first seed — tenants clone them to customise rather than editing in place.
 */

type SeedTemplate = Omit<ChecklistTemplate, 'tenantId' | 'createdAt' | 'updatedAt'> & {
  description: string;
  version: number;
  isActive: boolean;
  tasks: Array<Omit<TaskTemplate, 'tenantId' | 'checklistTemplateId' | 'createdAt' | 'updatedAt'>>;
};

const baseTask = (
  overrides: Partial<Omit<TaskTemplate, 'tenantId' | 'checklistTemplateId' | 'createdAt' | 'updatedAt'>>,
): Omit<TaskTemplate, 'tenantId' | 'checklistTemplateId' | 'createdAt' | 'updatedAt'> =>
  ({
    id: '',
    name: 'Untitled',
    description: '',
    slaMinutes: 60,
    assignedRole: 'executor' as any,
    estimatedDurationMinutes: 15,
    isMandatory: true,
    groupId: 1,
    sequenceOrder: 1,
    ...overrides,
  } as any);

const tpl = (overrides: Partial<SeedTemplate> & Pick<SeedTemplate, 'name' | 'tasks'>): SeedTemplate => ({
  id: '',
  categoryId: '',
  operationType: 'maintenance' as any,
  description: '',
  version: 1,
  isActive: true,
  ...overrides,
});

// ─── AAC — Access, Assessment and Continuity of Care ────────────────────────

const aacPatientFlowAudit = tpl({
  name: 'NABH AAC — Patient Flow & Equipment Readiness Audit',
  description:
    'Monthly patient-flow audit covering triage equipment, stretcher availability, ' +
    'vital-sign monitors in A&E, and bed-management systems. ' +
    'NABH AAC.1, AAC.3, AAC.5.',
  tasks: [
    baseTask({
      name: 'Verify A&E triage monitors are functional (SpO2, NIBP, Temp)',
      description:
        'Power on each triage monitor, run a 60-second self-test, confirm all modules return values within calibration tolerance. Log pass/fail per unit. NABH AAC.1.1.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Inspect stretcher mechanical locks and wheel brakes',
      description:
        'Test Trendelenburg tilt, back-rest elevation, and side-rail locks. Each wheel brake must engage within 2 seconds. NABH AAC.1.2.',
      estimatedDurationMinutes: 15,
      slaMinutes: 60,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'Confirm crash-cart location, seal integrity, and last defibrillator check date',
      description:
        'Crash-cart seal must be intact. Defibrillator energy-output test must be ≤30 days old. Document defibrillator serial number. NABH AAC.3.1.',
      estimatedDurationMinutes: 10,
      slaMinutes: 30,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Validate bed-management system uptime and last downtime event',
      description:
        'Log into HIS/BMS, confirm current bed count matches physical count in 3 random wards. Record any system downtime in past 30 days. NABH AAC.5.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 4,
    }),
  ],
});

// ─── COP — Care of Patients ─────────────────────────────────────────────────

const copCriticalEquipmentMonthly = tpl({
  name: 'NABH COP — Critical Life-Support Equipment Monthly Check',
  description:
    'Monthly readiness verification of ventilators, defibrillators, infusion pumps, ' +
    'patient monitors, and anaesthesia machines across ICU and OT. ' +
    'NABH COP.2, COP.5, COP.8.',
  tasks: [
    baseTask({
      name: 'Ventilator — flow sensor, pressure transducer, and O2 sensor check',
      description:
        'Connect test lung. Run mandatory self-test sequence. Verify tidal volume deviation ≤5% of set value at 500 mL. Log sensor readings. NABH COP.2.1 / AAMI 2E20.',
      estimatedDurationMinutes: 25,
      slaMinutes: 90,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Defibrillator — energy output verification at 50J, 150J, 360J',
      description:
        'Use calibrated energy-meter (AAMI DF80). Record actual vs set Joules. Maximum permitted deviation: ±15% or ±3J, whichever is greater. NABH COP.5.1.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'Infusion Pump — flow-rate accuracy at 5 mL/h, 50 mL/h, 250 mL/h',
      description:
        'Gravimetric test using distilled water. Acceptable deviation: ±5% at rates ≥5 mL/h per IEC 60601-2-24. NABH COP.2.2.',
      estimatedDurationMinutes: 30,
      slaMinutes: 120,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Patient Monitor — SpO2, NIBP, ECG lead continuity, and temp probe check',
      description:
        'Attach simulator. Verify SpO2 deviation ≤2%, NIBP ±5 mmHg, ECG amplitude ±10%. NABH COP.2.3 / AAMI EC53.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 4,
    }),
    baseTask({
      name: 'Anaesthesia Machine — vaporiser concentration and flow-meter check',
      description:
        'Gas analyser on each vaporiser agent (Sevo, Des, Iso). Actual concentration must be within ±0.2 vol% of dial setting. Check N2O flow-meter linearity. NABH COP.8 / ISO 80601-2-13.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 5,
    }),
    baseTask({
      name: 'ECMO — pump RPM calibration and oxygenator pressure check',
      description:
        'Compare pump console flow display against calibrated flow probe. Oxygenator ΔP must be within manufacturer spec. Document hours on oxygenator. NABH COP.2.4 / ELSO guidelines.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 6,
    }),
  ],
});

const copRadiologyQualityMonthly = tpl({
  name: 'NABH COP — Radiology & Imaging Quality Assurance Monthly',
  description:
    'Monthly QA for MRI, CT, Ultrasound, and X-Ray covering image quality, ' +
    'radiation output, and detector performance. ' +
    'NABH COP.10, AERB Safety Code AERB/SC/MED-2, AERB/SC/MED-3.',
  tasks: [
    baseTask({
      name: 'MRI — phantom image uniformity, SNR, and geometric accuracy',
      description:
        'Use ACR MRI phantom. Measure signal uniformity ≥75%, SNR ≥200, geometric accuracy ≤2 mm. Log field strength and coil temperatures. AERB/SC/MED-3 §4.2.',
      estimatedDurationMinutes: 45,
      slaMinutes: 120,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'CT Scanner — kVp accuracy, tube output (mAs), CTDI measurement',
      description:
        'Use ionisation chamber in CTDI phantom. CTDI100 must be within ±10% of published protocol value. kVp accuracy ±5 kV. AERB/SC/MED-2 §5.1.',
      estimatedDurationMinutes: 45,
      slaMinutes: 120,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'X-Ray — kVp, timer linearity, and beam collimation check',
      description:
        'Use kVp meter (NCRP calibrated). kVp accuracy ±5%. Timer linearity ±10% at short exposures. Collimation deviation ≤2% of SID. AERB/SC/MED-2 §4.1.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Ultrasound — image quality phantom and probe element check',
      description:
        'Use AIUM/CIRS phantom. Measure axial resolution, lateral resolution, and depth penetration. Identify dead elements with probe array test. NABH COP.10 / IEC 61391-1.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 4,
    }),
    baseTask({
      name: 'ECG/EKG — 1 mV calibration pulse, lead continuity, and frequency response',
      description:
        'Use ECG simulator. Verify 1 mV = 10 mm deflection ±5%. All 12 leads must show waveform without artefact. Frequency response 0.5–150 Hz. AAMI EC11 / NABH COP.2.3.',
      estimatedDurationMinutes: 15,
      slaMinutes: 45,
      sequenceOrder: 5,
    }),
  ],
});

// ─── MOM — Management of Medications ────────────────────────────────────────

const momPharmacyRefrigerationDaily = tpl({
  name: 'NABH MOM — Pharmacy Refrigerator & Cold Chain Daily Check',
  description:
    'Daily verification of pharmacy cold-chain equipment — vaccine/medication refrigerators, ' +
    'blood-bank units, and temperature logging systems. ' +
    'NABH MOM.4, WHO PQS E003, WHO PQS E004.',
  tasks: [
    baseTask({
      name: 'Record pharmacy refrigerator door temperatures (morning + evening)',
      description:
        'Read calibrated digital thermometer probe. Accept range: 2°C–8°C. If out-of-range, escalate to pharmacist within 15 minutes and log deviation event. NABH MOM.4.1.',
      estimatedDurationMinutes: 5,
      slaMinutes: 15,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Verify temperature logger / data-logger device is active and charging',
      description:
        'Check device battery level ≥20%. Confirm last data sync was ≤2 hours ago. If logger is offline, switch to manual log and notify biomed. NABH MOM.4.2.',
      estimatedDurationMinutes: 5,
      slaMinutes: 15,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'Blood-bank refrigerator — temperature and alarm test',
      description:
        'Confirm blood-bank unit at 4°C ±2°C. Briefly open door to trigger alarm; alarm must sound within 60 seconds. Reset and document. NABH MOM.4.3 / NABH COP.5.2.',
      estimatedDurationMinutes: 10,
      slaMinutes: 30,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Vaccine refrigerator — vaccine tray inspection and shake-test vials',
      description:
        'Visually inspect trays — no frozen vials, no expired vaccines. Perform shake test on one vial per batch. Document batch numbers and expiry. NABH MOM.4.4 / WHO EPI.',
      estimatedDurationMinutes: 10,
      slaMinutes: 30,
      sequenceOrder: 4,
    }),
    baseTask({
      name: 'Verify backup power (UPS/generator) connects pharmacy cold-chain on test',
      description:
        'Monthly: simulate mains failure; verify cold-chain equipment transfers to backup ≤30 seconds. Daily: confirm UPS battery green and transfer switch not alarming. NABH MOM.4.5.',
      estimatedDurationMinutes: 10,
      slaMinutes: 30,
      sequenceOrder: 5,
    }),
  ],
});

// ─── HIC — Hospital Infection Control ───────────────────────────────────────

const hicSterilizerWeekly = tpl({
  name: 'NABH HIC — Sterilizer & Autoclave Validation Weekly',
  description:
    'Weekly validation of steam sterilizers and autoclaves including Bowie-Dick test, ' +
    'biological indicator readout, and load records. ' +
    'NABH HIC.4, EN 285, WHO IMCI sterilization guidelines.',
  tasks: [
    baseTask({
      name: 'Run Bowie-Dick (BD) test on pre-vacuum steam sterilizer — first load of day',
      description:
        'Place BD test pack at geometric centre of empty chamber. Run 134°C / 3.5-minute BD cycle. Interpret indicator sheet — uniform colour change = pass. Any pale area = fail; quarantine and report. NABH HIC.4.1 / EN 285 §10.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Read biological indicator (BI) spore test from previous weekly run',
      description:
        'Read Geobacillus stearothermophilus spore BI incubated at 56°C for 48 hours. Pass = no colour change (sterility confirmed). Fail = colour change; quarantine all loads since last pass; notify IPCU. NABH HIC.4.2.',
      estimatedDurationMinutes: 10,
      slaMinutes: 30,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'Verify sterilizer chamber temperature and pressure chart recorder',
      description:
        'Print chart from last 7 days. All full-cycle runs must show 134°C (±2°C) for ≥3 minutes (gravity) or 3.5 minutes (pre-vacuum). File chart in log book. NABH HIC.4.3.',
      estimatedDurationMinutes: 15,
      slaMinutes: 45,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Check autoclave door gasket, locking mechanism, and safety valve',
      description:
        'Visually inspect rubber gasket for cracks or compression set. Test door lock — must engage and seal with <5 kg force. Safety valve must lift at rated pressure. NABH HIC.4.4.',
      estimatedDurationMinutes: 15,
      slaMinutes: 45,
      sequenceOrder: 4,
    }),
    baseTask({
      name: 'ETO sterilizer (if present) — residual gas aeration cycle completion check',
      description:
        'Confirm aeration cycle completed for all loads (minimum 8 hours at 50°C or per manufacturer). Do NOT open chamber before aeration cycle completes. Log aeration cycle end time. NABH HIC.4.5.',
      estimatedDurationMinutes: 10,
      slaMinutes: 30,
      sequenceOrder: 5,
    }),
  ],
});

// ─── FMS — Facility Management & Safety ─────────────────────────────────────

const fmsFireSafetyQuarterly = tpl({
  name: 'NABH FMS — Fire Safety Systems Quarterly Inspection',
  description:
    'Quarterly inspection of fire detection, suppression, and evacuation systems per ' +
    'NABH FMS.1 and National Building Code of India Part 4 (Fire and Life Safety). ' +
    'Covers detectors, suppression, hydrant, and drill.',
  tasks: [
    baseTask({
      name: 'Smoke detector test — all patient-care areas and stairwells',
      description:
        'Use aerosol smoke tester on every detector in ICU, OT corridor, wards, and stairwells. Each must trigger alarm at Fire Alarm Control Panel within 30 seconds. Document detector IDs. NABH FMS.1.1 / NBC Part 4 §9.',
      estimatedDurationMinutes: 60,
      slaMinutes: 180,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Sprinkler head inspection — ICU, pharmacy store, electrical panels',
      description:
        'Visual inspection: no paint, corrosion, or obstructions within 450 mm of sprinkler head. Confirm pendant heads are not inverted. Log any discrepancies for replacement. NABH FMS.1.2.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'Fire hydrant pressure and hose reel flow test',
      description:
        'Open hose reel valve fully. Static pressure ≥3.5 bar; flow pressure ≥2 bar at hose end. If below spec, notify facilities and lock out reel. NABH FMS.1.3 / TAC guidelines.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Fire extinguisher — weight, seal, and inspection tag check',
      description:
        'Weigh each CO2 cylinder (compare against rated weight stamped on neck); recharge if ≥10% loss. ABC dry-powder: shake and check pressure gauge in green zone. Replace any that are out-of-date (annual service label). NABH FMS.1.4.',
      estimatedDurationMinutes: 45,
      slaMinutes: 120,
      sequenceOrder: 4,
    }),
    baseTask({
      name: 'Fire evacuation drill — one floor per quarter, document drill time and gaps',
      description:
        'Conduct unannounced drill on designated floor. All patients notified by PA. Staff follow evacuation plan. Record time from alarm to floor cleared. Identify and document any gaps. NABH FMS.1.5.',
      estimatedDurationMinutes: 60,
      slaMinutes: 120,
      sequenceOrder: 5,
    }),
  ],
});

const fmsMedicalGasMonthly = tpl({
  name: 'NABH FMS — Medical Gas Pipeline Monthly Inspection',
  description:
    'Monthly pressure, purity, and flow inspection of piped medical gas systems: ' +
    'O2, N2O, vacuum, and medical air. NABH FMS.5 / HTM 02-01 / NFPA 99.',
  tasks: [
    baseTask({
      name: 'Record pipeline pressure at zone valves — O2, N2O, medical air, vacuum',
      description:
        'Check pressure gauge at each zone valve box. O2: 4–5 bar. N2O: 4–5 bar. Medical air: 4–5 bar. Vacuum: −0.4 bar (minimum). Out-of-spec requires immediate notification to facility manager. NABH FMS.5.1.',
      estimatedDurationMinutes: 30,
      slaMinutes: 60,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Zone valve isolation test — confirm downstream outlets depressurise',
      description:
        'Close each zone valve one at a time (not in patient-occupied zones). Confirm outlets downstream show zero pressure within 60 seconds. Re-open fully. NABH FMS.5.2.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'O2 purity test at bedhead outlet — minimum 99.5% by paramagnetic analyser',
      description:
        'Connect paramagnetic O2 analyser to one outlet per ward. Purity must be ≥99.5%. Record outlet ID, ward, and reading. Any reading <99% requires pipeline purge and investigation. NABH FMS.5.3 / HTM 02-01 §6.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Vacuum pump performance — suction pressure and trap inspection',
      description:
        'Record vacuum suction at central plant: minimum −0.6 bar. Inspect liquid separator trap — empty if ≥25% full. Log oil level in oil-seal pumps. NABH FMS.5.4.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 4,
    }),
    baseTask({
      name: 'Medical air compressor — pressure dew point and oil-water separator check',
      description:
        'Pressure dew point must be ≤−46°C at line pressure (BS EN ISO 7396-1). Drain oil-water separator. Check air quality per Class C (ISO 8573-1). NABH FMS.5.5.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 5,
    }),
  ],
});

const fmsGeneratorWeekly = tpl({
  name: 'NABH FMS — Backup Generator & UPS Weekly Test',
  description:
    'Weekly test of DG sets and UPS systems to confirm uninterrupted power for ' +
    'critical clinical areas. NABH FMS.4, National Electrical Code India.',
  tasks: [
    baseTask({
      name: 'DG set — start, load acceptance, and stable-voltage test',
      description:
        'Start DG set on no-load. After 2-minute warm-up, apply critical-load bus. Voltage must stabilise at 415V ±6% within 10 seconds. Run at ≥50% rated load for 30 minutes. Record voltage, frequency, and fuel level. NABH FMS.4.1.',
      estimatedDurationMinutes: 40,
      slaMinutes: 90,
      sequenceOrder: 1,
    }),
    baseTask({
      name: 'Automatic Transfer Switch (ATS) — switchover time measurement',
      description:
        'Simulate mains failure at the MLDB. ATS must transfer critical load to DG within ≤15 seconds (ICU/OT requirement). Measure with stopwatch. NABH FMS.4.2.',
      estimatedDurationMinutes: 15,
      slaMinutes: 45,
      sequenceOrder: 2,
    }),
    baseTask({
      name: 'UPS battery — state-of-charge, ambient temperature, and runtime estimate',
      description:
        'Read UPS management console. Battery SoC ≥90%. Ambient temperature ≤25°C (derate if higher). Estimated runtime must cover ≥30 minutes for ICU/OT UPS banks. Log each UPS serial number. NABH FMS.4.3.',
      estimatedDurationMinutes: 20,
      slaMinutes: 60,
      sequenceOrder: 3,
    }),
    baseTask({
      name: 'Earthing and earth leakage circuit breaker (ELCB) test in OT and ICU',
      description:
        'Use earth-loop tester. Earth resistance ≤1 Ω per IS 3043. Trip ELCB with test button — must trip within 30 ms. Re-set after test. NABH FMS.4.4.',
      estimatedDurationMinutes: 30,
      slaMinutes: 90,
      sequenceOrder: 4,
    }),
  ],
});

export const NABH_TEMPLATES: SeedTemplate[] = [
  aacPatientFlowAudit,
  copCriticalEquipmentMonthly,
  copRadiologyQualityMonthly,
  momPharmacyRefrigerationDaily,
  hicSterilizerWeekly,
  fmsFireSafetyQuarterly,
  fmsMedicalGasMonthly,
  fmsGeneratorWeekly,
];

export function instantiateNabhTemplates(
  tenantId: string,
  newId: () => string = () => Math.random().toString(36).slice(2),
): { checklists: ChecklistTemplate[]; tasks: TaskTemplate[] } {
  const checklists: ChecklistTemplate[] = [];
  const tasks: TaskTemplate[] = [];

  for (const seed of NABH_TEMPLATES) {
    const checklistId = newId();
    checklists.push({
      ...seed,
      id: checklistId,
      tenantId,
      isActive: true,
    } as ChecklistTemplate);

    seed.tasks.forEach((t, index) => {
      tasks.push({
        ...(t as any),
        id: newId(),
        tenantId,
        checklistTemplateId: checklistId,
        ordering: index + 1,
      } as TaskTemplate);
    });
  }

  return { checklists, tasks };
}
