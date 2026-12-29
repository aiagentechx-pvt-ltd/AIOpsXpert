export * from './context';
export * from './errors';
export * from './version-conflict.error';
export * from './insufficient-stock.error';
export * from './interfaces';
export * from './capabilities';
export * from './topology';
export * from './asset-dependency';
export * from './asset-category.repository';
export * from './work-order.repository';
export * from './breakdown-analytics';
export * from './asset.repository';
export * from './asset-decision.repository';
export * from './site.repository';
export * from './asset-transfer.repository';
export * from './downtime.repository';
export * from './calendar.repository';
export * from './financial.repository';
export * from './procurement.repository';
export * from './template.repository';
export * from './workforce.repository';
export * from './task.repository';
export * from './repository.tokens';
export * from './designation.repository';
export * from './skill.repository';
export * from './assignment-rule.repository';
export * from './work-request.repository';
export * from './spare-part.repository';
export * from './spare-part-usage.repository';
export * from './purchase-order.repository';
export * from './procedure.repository';
export * from './notification.repository';
export * from './feature-flag.repository';
export * from './invoice.model';
export * from './invoice.repository';
export * from './payment.model';
export * from './payment.repository';
export * from './payment-gateway.interface';
export * from './report.repository';
export * from './automation-rule.repository';
export * from './api-key.repository';
export * from './oee.repository';
export * from './escalation-rule.repository';
export * from './incident.repository';
export * from './ai-suggestion';
export * from './asset-health';
export * from './operational-memory';
export * from './asset-identification';
export * from './vendor-intelligence';
export * from './data-import.repository';
export * from './pm-schedule.repository';
export * from './tenant-config.repository';
export * from './pm-category-config.repository';
export * from './meter-reading.repository';
export * from './pm-execution-log.repository';
export * from './parts-indent.repository';
export * from './wo-type-policy.repository';
export * from './breakdown-reason.repository';
export * from './breakdown-sla-target.repository';
export * from './tenant-dek.repository';
export * from './vendor-payout';
export * from './vendor-payout.repository';
export * from './calibration.interfaces';
export * from './calibration.repository';
export * from './travel-log.repository';
export * from './audit-log.repository';
export * from './audit-job-run.repository';
export * from './production-run.repository';
export * from './iot.interfaces';
export * from './iot.repository';
export * from './predictive.interfaces';
export * from './predictive-v2.interfaces';
export * from './migration.interfaces';
export * from './migration-snapshot.repository';
export * from './ai-feature.interfaces';
export * from './sync-hardening.interfaces';
export * from './plan-enforcement.engine';
export * from './process-workflow.interfaces';
export * from './regulated-audit-ledger';
export * from './process-workflow.repository';
export * from './material';
export * from './material.repository';
export * from './warehouse';
export * from './warehouse.repository';

export interface CurrencyMaster {
  code: string;
  symbol: string;
  name: string;
  isActive: boolean;
}

export interface ExchangeRate {
  id: string;
  baseCurrencyCode: string;
  targetCurrencyCode: string;
  rate: number;
  effectiveDate: Date;
  source: string;
}

export const priorityWeights: Record<string, number> = {
  ['low']: 1,
  ['medium']: 2,
  ['high']: 3,
  ['critical']: 5,
};

export const taskStatusFactors: Record<string, number> = {
  ['assigned']: 0.5,
  ['in_progress']: 1,
  ['paused']: 0.7,
};

export function priorityRank(priority: string): number {
  return priorityWeights[priority] || 1;
}

export interface UnitOfWork {
  runInTransaction<T>(work: () => Promise<T>): Promise<T>;
}
export const UNIT_OF_WORK = 'UNIT_OF_WORK';

export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
