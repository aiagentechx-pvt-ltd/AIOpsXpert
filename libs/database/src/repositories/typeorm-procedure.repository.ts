import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Procedure, ProcedureStep, ProcedureRepository } from '@aiopsxpert/domain';
import { ProcedureEntity } from '../entities/procedure.entity';
import { ProcedureStepEntity } from '../entities/procedure-step.entity';
import { updateKeepingIdentity } from './safe-updates';

@Injectable()
export class TypeOrmProcedureRepository implements ProcedureRepository {
  constructor(
    @InjectRepository(ProcedureEntity)
    private readonly procedureRepository: Repository<ProcedureEntity>,
    @InjectRepository(ProcedureStepEntity)
    private readonly stepRepository: Repository<ProcedureStepEntity>,
  ) {}

  private mapProcedureToDomain(entity: ProcedureEntity): Procedure {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      title: entity.title,
      description: entity.description,
      category: entity.category,
      assetCategoryId: entity.assetCategoryId,
      version: entity.sopVersion,
      status: entity.status,
      createdBy: entity.createdBy || '',
      createdAt: entity.createdAt,
      publishedAt: entity.publishedAt,
      estimatedDurationMinutes: entity.estimatedDurationMinutes,
      requiredTools: entity.requiredTools,
      safetyWarnings: entity.safetyWarnings,
      tags: entity.tags,
      deviationCount: entity.deviationCount,
      lastDeviationAt: entity.lastDeviationAt,
      linkedCapaIds: entity.linkedCapaIds,
    };
  }

  private mapStepToDomain(entity: ProcedureStepEntity): ProcedureStep {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      procedureId: entity.procedureId,
      sequenceOrder: entity.sequenceOrder,
      title: entity.title,
      instruction: entity.instruction,
      photoUrls: entity.photoUrls,
      videoUrl: entity.videoUrl,
      warningText: entity.warningText,
      estimatedMinutes: entity.estimatedMinutes,
      requiresPhoto: entity.requiresPhoto,
      requiresSignoff: entity.requiresSignoff,
    };
  }

  async create(procedure: Procedure): Promise<Procedure> {
    const entity = this.procedureRepository.create(procedure);
    const saved = await this.procedureRepository.save(entity);
    return this.mapProcedureToDomain(saved);
  }

  async findByTenant(tenantId: string): Promise<Procedure[]> {
    const entities = await this.procedureRepository.find({ where: { tenantId } });
    return entities.map((e) => this.mapProcedureToDomain(e));
  }

  async findById(tenantId: string, id: string): Promise<Procedure | null> {
    const entity = await this.procedureRepository.findOne({ where: { id, tenantId } });
    return entity ? this.mapProcedureToDomain(entity) : null;
  }

  async findByAssetCategory(tenantId: string, assetCategoryId: string): Promise<Procedure[]> {
    const entities = await this.procedureRepository.find({ where: { tenantId, assetCategoryId } });
    return entities.map((e) => this.mapProcedureToDomain(e));
  }

  async findByTags(tenantId: string, tags: string[]): Promise<Procedure[]> {
    // Basic implementation using jsonb containment or similar
    const entities = await this.procedureRepository
      .createQueryBuilder('p')
      .where('p.tenant_id = :tenantId', { tenantId })
      .andWhere('p.tags ?| :tags', { tags })
      .getMany();
    return entities.map((e) => this.mapProcedureToDomain(e));
  }

  async publish(tenantId: string, id: string): Promise<Procedure> {
    await this.procedureRepository.update(
      { id, tenantId },
      {
        status: 'published' as any,
        publishedAt: new Date(),
      },
    );
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Procedure not found');
    return updated;
  }

  async archive(tenantId: string, id: string): Promise<Procedure> {
    await this.procedureRepository.update({ id, tenantId }, { status: 'archived' as any });
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Procedure not found');
    return updated;
  }

  async incrementVersion(tenantId: string, id: string): Promise<Procedure> {
    await this.procedureRepository
      .createQueryBuilder()
      .update(ProcedureEntity)
      .set({ sopVersion: () => 'sop_version + 1' })
      .where('id = :id AND tenant_id = :tenantId', { id, tenantId })
      .execute();
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Procedure not found');
    return updated;
  }

  async update(tenantId: string, id: string, updates: Partial<Omit<Procedure, 'id' | 'tenantId'>>): Promise<Procedure> {
    await updateKeepingIdentity(this.procedureRepository, { id, tenantId }, updates);
    const updated = await this.findById(tenantId, id);
    if (!updated) throw new Error('Procedure not found');
    return updated;
  }

  // Steps
  async createStep(step: ProcedureStep): Promise<ProcedureStep> {
    const entity = this.stepRepository.create(step);
    const saved = await this.stepRepository.save(entity);
    return this.mapStepToDomain(saved);
  }

  async findStepsByProcedure(tenantId: string, procedureId: string): Promise<ProcedureStep[]> {
    const entities = await this.stepRepository.find({
      where: { tenantId, procedureId },
      order: { sequenceOrder: 'ASC' },
    });
    return entities.map((e) => this.mapStepToDomain(e));
  }

  async updateStep(
    tenantId: string,
    id: string,
    updates: Partial<Omit<ProcedureStep, 'id' | 'tenantId'>>,
  ): Promise<ProcedureStep> {
    await this.stepRepository.update({ id, tenantId }, updates);
    const updated = await this.stepRepository.findOne({ where: { id, tenantId } });
    if (!updated) throw new Error('Step not found');
    return this.mapStepToDomain(updated);
  }

  async deleteStep(tenantId: string, id: string): Promise<void> {
    await this.stepRepository.delete({ id, tenantId });
  }

  async reorderSteps(tenantId: string, procedureId: string, orderedIds: string[]): Promise<void> {
    // Sequential update of sequence_order
    for (let i = 0; i < orderedIds.length; i++) {
      await this.stepRepository.update({ id: orderedIds[i], tenantId, procedureId }, { sequenceOrder: i + 1 });
    }
  }
}
