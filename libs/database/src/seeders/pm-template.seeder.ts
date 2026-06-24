import { IndustryType, IntervalType, PmCategory, WorkOrderPriority } from '@aiopsxpert/domain';

export interface PmTemplateSeed {
  name: string;
  category: PmCategory | string;
  interval: {
    type: IntervalType;
    value: number;
  };
  compliance?: string;
  riskClassification?: 'low' | 'medium' | 'high' | 'critical';
  requiresLoto?: boolean;
}

export const INDUSTRY_PM_TEMPLATES: Record<IndustryType, PmTemplateSeed[]> = {
  [IndustryType.Pharma]: [
    { name: 'HVAC AHU Filter Replacement', category: PmCategory.Hvac, interval: { type: IntervalType.Days, value: 90 }, compliance: 'gmp', riskClassification: 'high', requiresLoto: false },
    { name: 'Clean Room Pressure Differential Check', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 1 }, compliance: 'gmp', riskClassification: 'critical' },
    { name: 'Autoclave Validation', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 180 }, compliance: '21cfr_part11' },
  ],
  [IndustryType.Automotive]: [
    { name: 'CNC Machine Spindle Lubrication', category: PmCategory.Mechanical, interval: { type: IntervalType.RuntimeHours, value: 500 } },
    { name: 'Robotic Arm Calibration', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 30 } },
    { name: 'Conveyor Belt Tension Check', category: PmCategory.Mechanical, interval: { type: IntervalType.Days, value: 7 } },
  ],
  [IndustryType.Textile]: [
    { name: 'Loom Shuttle Mechanism Inspection', category: PmCategory.Mechanical, interval: { type: IntervalType.Days, value: 14 } },
    { name: 'Dyeing Machine pH Calibration', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 7 } },
  ],
  [IndustryType.FoodProcessing]: [
    { name: 'Cold Storage Temperature Calibration', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 1 } },
    { name: 'Conveyor Sanitization', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 1 } },
  ],
  [IndustryType.Hotel]: [
    { name: 'HVAC Chiller PM', category: PmCategory.Hvac, interval: { type: IntervalType.Days, value: 90 } },
    { name: 'Elevator Annual Inspection', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 365 } },
    { name: 'Fire Extinguisher Check', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 30 } },
  ],
  [IndustryType.Hospital]: [
    { name: 'Medical Gas Pipeline Inspection', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 30 } },
    { name: 'X-Ray Machine Calibration', category: PmCategory.Calibration, interval: { type: IntervalType.Days, value: 90 } },
    { name: 'Biomedical Equipment PM', category: PmCategory.Electrical, interval: { type: IntervalType.Days, value: 180 } },
  ],
  [IndustryType.FacilityManagement]: [
    { name: 'Fire Alarm System Test', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 30 } },
    { name: 'Generator No-Load Test', category: PmCategory.Electrical, interval: { type: IntervalType.Days, value: 30 } },
  ],
  [IndustryType.Logistics]: [
    { name: 'Forklift Battery Maintenance', category: PmCategory.Electrical, interval: { type: IntervalType.Days, value: 30 } },
    { name: 'Dock Leveler Lubrication', category: PmCategory.Mechanical, interval: { type: IntervalType.Days, value: 90 } },
  ],
  [IndustryType.General]: [
    { name: 'General Safety Inspection', category: PmCategory.Safety, interval: { type: IntervalType.Days, value: 30 } },
  ]
};
