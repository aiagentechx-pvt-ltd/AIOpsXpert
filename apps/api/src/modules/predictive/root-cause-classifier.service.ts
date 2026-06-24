import { Injectable } from '@nestjs/common';

export interface RootCauseResult {
  rootCause: string;
  category: 'mechanical' | 'electrical' | 'thermal' | 'lubrication' | 'wear' | 'external' | 'unknown';
  timeToFixMinutes: number;
  confidence: 'high' | 'medium' | 'low';
  recommendedAction: string;
}

/**
 * Rule-based root cause classifier.
 * Maps (readingType, anomalyScore, assetType) to a root cause label and
 * estimated time-to-fix. Designed to be replaced with an ML model once
 * sufficient labeled historical data is available.
 */
@Injectable()
export class RootCauseClassifierService {
  classify(readingType: string, anomalyScore: number, assetType?: string): RootCauseResult {
    const key = readingType.toLowerCase();

    if (key.includes('vibration') || key.includes('vibr')) {
      if (anomalyScore > 5) {
        return {
          rootCause: 'Severe bearing or shaft misalignment',
          category: 'mechanical',
          timeToFixMinutes: 240,
          confidence: 'high',
          recommendedAction: 'Immediate shutdown for bearing inspection and alignment check.',
        };
      }
      return {
        rootCause: 'Developing bearing wear or loose mounting',
        category: 'wear',
        timeToFixMinutes: 120,
        confidence: 'medium',
        recommendedAction: 'Schedule bearing inspection and re-torque mounting bolts within 48 hours.',
      };
    }

    if (key.includes('temperature') || key.includes('temp') || key.includes('thermal')) {
      if (anomalyScore > 4) {
        return {
          rootCause: 'Overheating — cooling failure or blocked airflow',
          category: 'thermal',
          timeToFixMinutes: 90,
          confidence: 'high',
          recommendedAction: 'Check coolant levels, clean heat exchanger fins, and verify fan operation.',
        };
      }
      return {
        rootCause: 'Elevated operating temperature — early thermal anomaly',
        category: 'thermal',
        timeToFixMinutes: 60,
        confidence: 'medium',
        recommendedAction: 'Inspect lubrication system and check ambient temperature around asset.',
      };
    }

    if (key.includes('current') || key.includes('ampere') || key.includes('amp')) {
      return {
        rootCause: 'Abnormal motor current — possible winding fault or overload',
        category: 'electrical',
        timeToFixMinutes: 180,
        confidence: 'medium',
        recommendedAction: 'Measure insulation resistance; check for overloaded drive or phase imbalance.',
      };
    }

    if (key.includes('pressure') || key.includes('psi') || key.includes('bar')) {
      if (anomalyScore > 3) {
        return {
          rootCause: 'Hydraulic or pneumatic leak / pressure loss',
          category: 'mechanical',
          timeToFixMinutes: 150,
          confidence: 'high',
          recommendedAction: 'Trace and seal leaks; inspect seals, hoses, and fittings.',
        };
      }
      return {
        rootCause: 'Marginal pressure deviation — potential filter clog',
        category: 'mechanical',
        timeToFixMinutes: 45,
        confidence: 'low',
        recommendedAction: 'Replace pressure filter and check pump output.',
      };
    }

    if (key.includes('oil') || key.includes('lube') || key.includes('lubrication')) {
      return {
        rootCause: 'Lubrication degradation or insufficient oil film',
        category: 'lubrication',
        timeToFixMinutes: 60,
        confidence: 'medium',
        recommendedAction: 'Sample oil for analysis; top up or replace lubricant per schedule.',
      };
    }

    if (key.includes('speed') || key.includes('rpm')) {
      return {
        rootCause: 'Speed deviation — belt slip or coupling wear',
        category: 'mechanical',
        timeToFixMinutes: 90,
        confidence: 'medium',
        recommendedAction: 'Inspect belt tension and condition; check coupling for wear.',
      };
    }

    return {
      rootCause: 'Unclassified anomaly — manual inspection required',
      category: 'unknown',
      timeToFixMinutes: 120,
      confidence: 'low',
      recommendedAction: 'Assign a skilled technician to perform a full diagnostic inspection.',
    };
  }
}
