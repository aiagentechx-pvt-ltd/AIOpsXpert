import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { DataImportEntityType, DataImportStatus, JsonObject } from '@aiopsxpert/domain';

@Entity('data_import_jobs')
export class DataImportJobEntity extends BaseTenantEntity {
  @Column({ type: 'enum', enum: DataImportEntityType, name: 'entity_type' })
  entityType!: DataImportEntityType;

  @Column({ name: 'file_name' })
  fileName!: string;

  @Column({ type: 'enum', enum: DataImportStatus, default: DataImportStatus.Pending })
  status!: DataImportStatus;

  @Column({ name: 'total_rows', type: 'int', default: 0 })
  totalRows!: number;

  @Column({ name: 'valid_rows', type: 'int', default: 0 })
  validRows!: number;

  @Column({ name: 'error_rows', type: 'int', default: 0 })
  errorRows!: number;

  @Column({ type: 'jsonb', nullable: true })
  errors?: JsonObject;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamp' })
  completedAt?: Date;
}
