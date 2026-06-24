import { TenantScoped } from './interfaces';

export enum MigrationStatus {
  Pending = 'pending',
  Processing = 'processing',
  Completed = 'completed',
  Failed = 'failed'
}

export enum MigrationSource {
  MaintainX = 'maintainx',
  UpKeep = 'upkeep',
  CSV = 'csv',
  Excel = 'excel'
}

export interface MigrationFieldMapping {
  sourceField: string;
  targetField: string;
  transform?: string; // name of transform function
  defaultValue?: any;
  isRequired: boolean;
}

export interface MigrationJob extends TenantScoped {
  id: string;
  source: MigrationSource;
  status: MigrationStatus;
  fileName: string;
  fileUrl: string;
  mappings: MigrationFieldMapping[];
  stats: {
    totalRows: number;
    processedRows: number;
    failedRows: number;
  };
  errors?: string[];
  importBatchId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MigrationTemplate {
  id: string;
  name: string;
  source: MigrationSource;
  targetEntity: string; // 'asset', 'work-order', 'site', etc.
  mappings: MigrationFieldMapping[];
}

export interface MigrationPlaybookStep {
  order: number;
  templateId: string;
  description: string;
  isRequired: boolean;
}

export interface MigrationPlaybook {
  id: string;
  name: string;
  description: string;
  source: MigrationSource;
  steps: MigrationPlaybookStep[];
}
