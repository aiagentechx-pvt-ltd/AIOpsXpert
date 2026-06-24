import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DataImportJob, DataImportRepository, DataImportStatus } from '@aiopsxpert/domain';
import { DataImportJobEntity } from '../entities/data-import-job.entity';

@Injectable()
export class TypeOrmDataImportRepository implements DataImportRepository {
  constructor(
    @InjectRepository(DataImportJobEntity)
    private readonly repository: Repository<DataImportJobEntity>
  ) {}

  private mapToDomain(entity: DataImportJobEntity): DataImportJob {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      entityType: entity.entityType as any,
      fileName: entity.fileName,
      status: entity.status,
      totalRows: entity.totalRows,
      validRows: entity.validRows,
      errorRows: entity.errorRows,
      errors: entity.errors,
      createdBy: entity.createdBy || '',
      createdAt: entity.createdAt,
      completedAt: entity.completedAt,
    };
  }

  async create(job: DataImportJob): Promise<DataImportJob> {
    const entity = this.repository.create(job as any) as unknown as DataImportJobEntity;
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<DataImportJob[]> {
    const entities = await this.repository.find({ where: { tenantId }, order: { createdAt: 'DESC' } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<DataImportJob | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async updateStatus(tenantId: string, id: string, status: DataImportStatus, errors?: any): Promise<DataImportJob> {
    const update: any = { status };
    if (errors) update.errors = errors;
    if (status === DataImportStatus.Completed || status === DataImportStatus.Failed) {
      update.completedAt = new Date();
    }
    await this.repository.update({ id, tenantId }, update);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('DataImportJob not found');
    return updated;
  }

  async updateProgress(tenantId: string, id: string, validRows: number, errorRows: number): Promise<void> {
    await this.repository.update({ id, tenantId }, { validRows, errorRows });
  }
}
