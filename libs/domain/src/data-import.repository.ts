import { DataImportJob, DataImportStatus } from './interfaces';

export interface DataImportRepository {
  create(job: DataImportJob): Promise<DataImportJob>;
  findByTenant(tenantId: string): Promise<DataImportJob[]>;
  findById(tenantId: string, id: string): Promise<DataImportJob | null>;
  updateStatus(tenantId: string, id: string, status: DataImportStatus, errors?: any): Promise<DataImportJob>;
  updateProgress(tenantId: string, id: string, validRows: number, errorRows: number): Promise<void>;
}
