import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WorkRequest, WorkRequestRepository, WorkRequestStatus } from '@aiopsxpert/domain';
import { WorkRequestEntity } from '../entities/work-request.entity';

@Injectable()
export class TypeOrmWorkRequestRepository implements WorkRequestRepository {
  constructor(
    @InjectRepository(WorkRequestEntity)
    private readonly repository: Repository<WorkRequestEntity>
  ) {}

  private mapToDomain(entity: WorkRequestEntity): WorkRequest {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      title: entity.title,
      description: entity.description,
      requestedBy: entity.requestedBy,
      requestedAt: entity.requestedAt,
      priority: entity.priority,
      status: entity.status,
      assetId: entity.assetId,
      siteId: entity.siteId,
      photoUrls: entity.photoUrls,
      category: entity.category,
      convertedWorkOrderId: entity.convertedWorkOrderId,
      rejectedReason: entity.rejectedReason,
      respondedAt: entity.respondedAt,
      respondedBy: entity.respondedBy,
    };
  }

  async create(request: WorkRequest): Promise<WorkRequest> {
    const entity = this.repository.create({
      ...request,
      tenantId: request.tenantId,
    });
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<WorkRequest[]> {
    const entities = await this.repository.find({ where: { tenantId } });
    return entities.map(e => this.mapToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<WorkRequest | null> {
    const entity = await this.repository.findOne({ where: { id, tenantId } });
    return entity ? this.mapToDomain(entity) : null;
  }

  async updateStatus(
    tenantId: string,
    id: string,
    status: WorkRequestStatus,
    respondedBy?: string,
    rejectedReason?: string
  ): Promise<WorkRequest> {
    await this.repository.update(
      { id, tenantId },
      { 
        status, 
        respondedBy, 
        rejectedReason, 
        respondedAt: new Date() 
      }
    );
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('WorkRequest not found');
    return updated;
  }

  async listPending(tenantId: string): Promise<WorkRequest[]> {
    const entities = await this.repository.find({ 
      where: { 
        tenantId, 
        status: WorkRequestStatus.Submitted 
      } 
    });
    return entities.map(e => this.mapToDomain(e));
  }

  async countByStatus(tenantId: string): Promise<Record<WorkRequestStatus, number>> {
    const counts = await this.repository
      .createQueryBuilder('wr')
      .select('wr.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('wr.tenant_id = :tenantId', { tenantId })
      .groupBy('wr.status')
      .getRawMany();

    const result: any = {};
    Object.values(WorkRequestStatus).forEach(s => result[s] = 0);
    counts.forEach(c => result[c.status] = parseInt(c.count));
    return result;
  }

  async setConvertedWorkOrder(tenantId: string, id: string, workOrderId: string): Promise<void> {
    await this.repository.update(
      { id, tenantId },
      { 
        status: WorkRequestStatus.Converted, 
        convertedWorkOrderId: workOrderId,
        respondedAt: new Date()
      }
    );
  }
}
