import { ProcessWorkflowDefinitionVersion } from '@aiopsxpert/domain';

/**
 * Seeded Line Clearance definition — Tablet Compression (Schedule M compliant).
 *
 * Sprint 7 constraints:
 * - requiresWitness: false on all gates (Sprint 8)
 * - allowOfflineSign: true on stages 1-3, false on Final Approval
 * - Single signer throughout
 *
 * Content refined per Workflow Reality Review (Day 11).
 */
export const LC_TABLET_COMPRESSION_V1_DEFINITION_ID = 'def_lc_tablet_compression';
export const LC_TABLET_COMPRESSION_V1_VERSION_ID = 'defv_lc_tablet_compression_v1';

export const lcTabletCompressionV1Seed: Omit<ProcessWorkflowDefinitionVersion, 'tenantId'> = {
  id: LC_TABLET_COMPRESSION_V1_VERSION_ID,
  definitionId: LC_TABLET_COMPRESSION_V1_DEFINITION_ID,
  versionNumber: 1,
  displayName: 'LC-Tablet-Compression-v1',
  frozenAt: new Date('2026-05-27T00:00:00.000Z'),
  frozenBy: 'system_seed',
  createdBy: 'system_seed',
  createdAt: new Date('2026-05-27T00:00:00.000Z'),
  stages: [
    {
      id: 'stage_area_cleanliness',
      sequenceOrder: 1,
      name: 'Area Cleanliness Verification',
      description: 'Verify the compression area is clean and free of previous batch materials.',
      allowOfflineSign: true,
      checklistItems: [
        {
          id: 'ci_ac_01',
          sequenceOrder: 1,
          text: 'Previous batch materials, labels, and packaging have been completely removed from the area',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_ac_02',
          sequenceOrder: 2,
          text: 'Compression machine hopper is empty and visually clean',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_ac_03',
          sequenceOrder: 3,
          text: 'Floor and bench surfaces are free of powder residue',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_ac_04',
          sequenceOrder: 4,
          text: 'Cleaning log signed by cleaning personnel',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_ac_05',
          sequenceOrder: 5,
          text: 'Area status board updated to CLEANED',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_ac_06',
          sequenceOrder: 6,
          text: 'Photograph of clean compression area',
          responseType: 'photo',
          isRequired: true,
        },
      ],
      gates: [
        {
          id: 'gate_ac_operator_sign',
          name: 'Operator sign-off — Area Cleanliness',
          requiresWitness: false,
          requiresEvidenceTypes: ['photo'],
          allowOfflineSign: true,
        },
      ],
    },
    {
      id: 'stage_material_removal',
      sequenceOrder: 2,
      name: 'Material & Label Removal',
      description: 'Verify all materials from the previous batch have been removed and reconciled.',
      allowOfflineSign: true,
      checklistItems: [
        {
          id: 'ci_mr_01',
          sequenceOrder: 1,
          text: 'Previous batch batch number confirmed on removal checklist',
          responseType: 'text',
          isRequired: true,
          acceptanceCriteria: 'Enter previous batch number',
        },
        {
          id: 'ci_mr_02',
          sequenceOrder: 2,
          text: 'All in-process materials (IPC samples, rejected tablets) removed and logged',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_mr_03',
          sequenceOrder: 3,
          text: 'All product labels and batch records from previous batch removed from area',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_mr_04',
          sequenceOrder: 4,
          text: 'Punch and die set removed and sent for cleaning / storage',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_mr_05',
          sequenceOrder: 5,
          text: 'Weigh balance tared and zero-checked',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_mr_06',
          sequenceOrder: 6,
          text: 'Actual yield of previous batch recorded (kg)',
          responseType: 'numeric',
          isRequired: true,
          acceptanceCriteria: 'Must be within ± 2% of theoretical yield',
        },
      ],
      gates: [
        {
          id: 'gate_mr_operator_sign',
          name: 'Operator sign-off — Material Removal',
          requiresWitness: false,
          requiresEvidenceTypes: [],
          allowOfflineSign: true,
        },
      ],
    },
    {
      id: 'stage_documentation',
      sequenceOrder: 3,
      name: 'Documentation & Line Setup',
      description: 'Verify batch documentation is in place and machine is set up for the new batch.',
      allowOfflineSign: true,
      checklistItems: [
        {
          id: 'ci_doc_01',
          sequenceOrder: 1,
          text: 'BMR / BPR for incoming batch confirmed available',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_doc_02',
          sequenceOrder: 2,
          text: 'Incoming batch number entered on area status board',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_doc_03',
          sequenceOrder: 3,
          text: 'Correct punch and die set installed per BMR specification',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_doc_04',
          sequenceOrder: 4,
          text: 'Machine speed set per BMR (RPM)',
          responseType: 'numeric',
          isRequired: true,
          acceptanceCriteria: 'Per BMR specification',
        },
        {
          id: 'ci_doc_05',
          sequenceOrder: 5,
          text: 'Pre-compression and main compression force set per BMR',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_doc_06',
          sequenceOrder: 6,
          text: 'Environmental conditions (temp/RH) within specification',
          responseType: 'yes_no',
          isRequired: true,
        },
      ],
      gates: [
        {
          id: 'gate_doc_operator_sign',
          name: 'Operator sign-off — Documentation & Setup',
          requiresWitness: false,
          requiresEvidenceTypes: [],
          allowOfflineSign: true,
        },
      ],
    },
    {
      id: 'stage_final_approval',
      sequenceOrder: 4,
      name: 'Final QA Approval',
      description: 'QA officer reviews all stages and approves the line clearance.',
      allowOfflineSign: false,
      checklistItems: [
        {
          id: 'ci_qa_01',
          sequenceOrder: 1,
          text: 'All previous stages completed and signed',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_qa_02',
          sequenceOrder: 2,
          text: 'Photographic evidence reviewed and acceptable',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_qa_03',
          sequenceOrder: 3,
          text: 'No open deviations from previous batch that affect line clearance',
          responseType: 'yes_no',
          isRequired: true,
        },
        {
          id: 'ci_qa_04',
          sequenceOrder: 4,
          text: 'QA remarks (if any)',
          responseType: 'text',
          isRequired: false,
        },
      ],
      gates: [
        {
          id: 'gate_qa_final',
          name: 'QA Officer final sign-off',
          requiresWitness: false,
          requiresEvidenceTypes: [],
          allowOfflineSign: false,   // must be online for final regulatory signature
        },
      ],
    },
  ],
};
