import { ChecklistTemplate, TaskTemplate, UserRole, WorkOrderType } from '@aiopsxpert/domain';

/**
 * Pre-built checklist templates for Indian regulatory inspections.
 *
 * Seeded automatically by the tenant-onboarding service when the tenant's `country`
 * configuration is `IN`. Each template covers a statutory regime an Indian factory
 * must satisfy — these are the templates a maintenance team would otherwise have to
 * type up themselves on day one.
 *
 * Sources:
 *   - The Factories Act, 1948 (as amended) — covers fencing of machinery, lifting
 *     machines, pressure plant inspection, sanitation, lighting.
 *   - The Indian Boilers Act, 1923 — monthly mountings + safety-valve checks.
 *   - PESO (Petroleum & Explosives Safety Org) — quarterly inspections of LPG /
 *     ammonia / chlorine storage installations.
 *   - CPCB (Central Pollution Control Board) — monthly effluent + emission
 *     verification per CTO (Consent to Operate).
 *
 * Each template carries the section reference in `notes` so a factory inspector can
 * cross-check directly. Templates are read-only after first seed — tenants clone
 * them to customise rather than editing in place.
 */

/** A task before it has a place in a checklist: `instantiateIndiaTemplates` numbers it. */
type SeedTask = Omit<TaskTemplate, 'tenantId' | 'checklistTemplateId' | 'sequenceOrder'>;

type SeedTemplate = Omit<ChecklistTemplate, 'tenantId'> & {
  tasks: SeedTask[];
  description?: string;
};

const baseTemplate = (overrides: Partial<SeedTemplate>): SeedTemplate => ({
  id: '',
  name: 'Untitled',
  description: '',
  tasks: [],
  categoryId: '',
  operationType: WorkOrderType.Maintenance,
  ...overrides,
});

/**
 * Tasks go to a mechanic, the role that does the hands-on work.
 * All tasks of a checklist are in one group, so `sequenceOrder` alone sets their order.
 */
const baseTask = (overrides: Partial<SeedTask>): SeedTask => ({
  id: '',
  name: 'Untitled',
  description: '',
  slaMinutes: 60,
  assignedRole: UserRole.Mechanic,
  estimatedDurationMinutes: 15,
  isMandatory: true,
  groupId: 1,
  ...overrides,
});

export const INDIA_FACTORY_ACT_TEMPLATES: SeedTemplate[] = [
  baseTemplate({
    name: 'Factory Act §21 — Fencing of Machinery',
    description:
      'Monthly verification that every dangerous part of every machine is securely fenced, ' +
      'per Section 21 of the Factories Act 1948. Failure to fence is an offence under §92.',
    tasks: [
      baseTask({
        name: 'Inspect fixed guards on rotating shafts and gears',
        description: 'Verify all gear trains, couplings, and shafts are guarded. No missing screws or panels.',
        estimatedDurationMinutes: 15,
      }),
      baseTask({
        name: 'Verify interlocks on access doors',
        description: 'Open each guarded access door; the machine must trip within 0.5 seconds.',
        estimatedDurationMinutes: 10,
      }),
      baseTask({
        name: 'Confirm warning signage and lockout-tagout points are visible',
        description: 'Photograph any missing or damaged signage. Replace within 24 hours.',
        estimatedDurationMinutes: 10,
      }),
    ],
  }),

  baseTemplate({
    name: 'Factory Act §28 — Hoists, Lifts & Lifting Machines',
    description:
      'Six-monthly thorough examination of every hoist, lift, and lifting machine by a ' +
      'competent person, per §28. Certificate must be filed in Form 8.',
    tasks: [
      baseTask({
        name: 'Inspect wire ropes, chains and hooks for wear',
        description: 'Look for kinks, broken strands, corrosion. Replace if >5% strands broken in 8 diameters.',
        estimatedDurationMinutes: 20,
      }),
      baseTask({
        name: 'Verify Safe Working Load (SWL) marking and matches load test',
        description: 'SWL plate present and legible. Conduct 25% overload test if certificate is due.',
        estimatedDurationMinutes: 30,
      }),
      baseTask({
        name: 'Test brake, limit switch and overload cut-out',
        description: 'All three must engage under simulated condition.',
        estimatedDurationMinutes: 20,
      }),
      baseTask({
        name: 'Generate Form 8 certificate of examination',
        description: 'PDF certificate auto-generated; signed by competent person.',
        estimatedDurationMinutes: 10,
      }),
    ],
  }),

  baseTemplate({
    name: 'Indian Boilers Act §8 — Monthly Boiler Mountings',
    description:
      'Monthly verification of safety valves, water-level gauges, blowdown valves and pressure ' +
      'gauges on every steam boiler operating above 1 bar.',
    tasks: [
      baseTask({
        name: 'Test both safety valves at rated pressure',
        description: 'Each valve must lift within ±3% of set pressure and reseat cleanly.',
        estimatedDurationMinutes: 25,
      }),
      baseTask({
        name: 'Blow down the bottom drain and verify water level returns',
        description: 'Watch the gauge glass closely; check for sluggish refill.',
        estimatedDurationMinutes: 15,
      }),
      baseTask({
        name: 'Calibrate pressure gauge against master gauge',
        description: 'Accept within ±2 kPa across the full range.',
        estimatedDurationMinutes: 20,
      }),
      baseTask({
        name: 'Record TDS and verify chemical dosing',
        description: 'TDS must stay within the manufacturer-recommended band.',
        estimatedDurationMinutes: 10,
      }),
    ],
  }),

  baseTemplate({
    name: 'PESO — Quarterly LPG / Hazardous Storage Inspection',
    description:
      'Quarterly verification of pressure-storage vessels per PESO licence conditions. Required ' +
      'for any installation holding LPG, ammonia, chlorine, or flammable solvents above threshold.',
    tasks: [
      baseTask({
        name: 'Verify license and licence number is current',
        description: 'PESO license must be valid for the entire inspection window.',
        estimatedDurationMinutes: 5,
      }),
      baseTask({
        name: 'Walk-down storage area for leaks',
        description: 'Use a calibrated handheld gas detector. Sniff all flanges and valves.',
        estimatedDurationMinutes: 30,
      }),
      baseTask({
        name: 'Verify earthing continuity on every storage vessel',
        description: 'Resistance to earth must be < 5 Ω.',
        estimatedDurationMinutes: 20,
      }),
      baseTask({
        name: 'Inspect fire-fighting equipment and emergency shutoffs',
        description: 'Each shutoff valve must operate within 5 seconds.',
        estimatedDurationMinutes: 25,
      }),
    ],
  }),

  baseTemplate({
    name: 'CPCB — Monthly Effluent & Emission Verification',
    description:
      'Monthly self-verification of effluent and stack emissions against CTO conditions. ' +
      'Logbook must be available on request from the State PCB.',
    tasks: [
      baseTask({
        name: 'Sample effluent at the ETP outlet',
        description: 'Composite sample over 8 hours. Test pH, BOD, COD, TSS in-house or via NABL lab.',
        estimatedDurationMinutes: 60,
      }),
      baseTask({
        name: 'Verify online stack monitor calibration',
        description: 'Span gas + zero gas check. Drift must be within ±2%.',
        estimatedDurationMinutes: 30,
      }),
      baseTask({
        name: 'Confirm continuous data upload to CPCB servers',
        description: 'Last successful upload timestamp within the last hour.',
        estimatedDurationMinutes: 10,
      }),
    ],
  }),

  baseTemplate({
    name: 'Factory Act §41B — On-site Emergency Plan Drill',
    description:
      'Mandatory bi-annual on-site emergency drill for major-hazard installations under §41B. ' +
      'Records must be retained for 5 years and presented during DISH inspections.',
    tasks: [
      baseTask({
        name: 'Activate site emergency alarm and verify audibility in every zone',
        description: 'Maintain log of zones where alarm was inaudible.',
        estimatedDurationMinutes: 15,
      }),
      baseTask({
        name: 'Conduct headcount at every assembly point',
        description: 'Drill is invalid if headcount cannot be completed in 10 minutes.',
        estimatedDurationMinutes: 15,
      }),
      baseTask({
        name: 'Confirm communication with district authorities and mutual-aid partners',
        description: 'Call each emergency number on the contact tree.',
        estimatedDurationMinutes: 20,
      }),
      baseTask({
        name: 'Debrief and capture corrective actions',
        description: 'Lessons learned added to the next quarterly review.',
        estimatedDurationMinutes: 30,
      }),
    ],
  }),
];

/**
 * Returns the list of seed templates, applying `tenantId` to each row and assigning
 * fresh ids. Caller is responsible for persisting via the template repository.
 */
export function instantiateIndiaTemplates(
  tenantId: string,
  newId: () => string = () => Math.random().toString(36).slice(2),
): { checklists: ChecklistTemplate[]; tasks: TaskTemplate[] } {
  const checklists: ChecklistTemplate[] = [];
  const tasks: TaskTemplate[] = [];

  for (const seed of INDIA_FACTORY_ACT_TEMPLATES) {
    const checklistId = newId();
    checklists.push({
      ...seed,
      id: checklistId,
      tenantId,
    });

    seed.tasks.forEach((seedTask, index) => {
      tasks.push({
        ...seedTask,
        id: newId(),
        tenantId,
        checklistTemplateId: checklistId,
        sequenceOrder: index + 1,
      });
    });
  }

  return { checklists, tasks };
}
