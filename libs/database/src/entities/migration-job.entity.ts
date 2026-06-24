import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from '../entities/base.entity';
import { MigrationStatus, MigrationSource, MigrationFieldMapping } from '@aiopsxpert/domain';

@Entity('migration_jobs')
export class MigrationJobEntity extends BaseTenantEntity {
  @Column({ type: 'enum', enum: MigrationSource })
  source!: MigrationSource;

  @Column({ type: 'enum', enum: MigrationStatus, default: MigrationStatus.Pending })
  status!: MigrationStatus;

  @Column({ name: 'file_name' })
  fileName!: string;

  @Column({ name: 'file_url' })
  fileUrl!: string;

  @Column({ type: 'jsonb' })
  mappings!: MigrationFieldMapping[];

  @Column({ type: 'jsonb', default: { totalRows: 0, processedRows: 0, failedRows: 0 } })
  stats!: {
    totalRows: number;
    processedRows: number;
    failedRows: number;
  };

  @Column({ type: 'text', array: true, nullable: true })
  errors?: string[];

  @Index()
  @Column({ name: 'import_batch_id' })
  importBatchId!: string;
}
