import { Injectable, Inject } from '@nestjs/common';
import {
  PROCEDURE_REPOSITORY,
  ProcedureRepository,
  ProcedureStatus,
  Procedure,
  ProcedureStep,
  ProcedureDeviation,
  ProcedureDeviationReason,
  TenantContext,
  EntityNotFoundError,
} from '@aiopsxpert/domain';
import { Repository } from 'typeorm';
import { ProcedureDeviationEntity } from '@aiopsxpert/database';
import { CreateProcedureRequest } from '@aiopsxpert/api-contracts';

export const PROCEDURE_DEVIATION_REPO = 'PROCEDURE_DEVIATION_REPO';

export interface RecordDeviationDto {
  reason: ProcedureDeviationReason;
  description: string;
  reportedBy: string;
  correctionTaken?: string;
  capaId?: string;
  workOrderId?: string;
  procedureStepId?: string;
  occurredAt?: Date;
}

@Injectable()
export class ProcedureService {
  constructor(
    @Inject(PROCEDURE_REPOSITORY)
    private readonly procedureRepository: ProcedureRepository,
    @Inject(PROCEDURE_DEVIATION_REPO)
    private readonly deviationRepo: Repository<ProcedureDeviationEntity>,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async createProcedure(request: CreateProcedureRequest): Promise<Procedure> {
    const tenantId = this.tenantId;
    const procedure: Procedure = {
      id: '',
      tenantId,
      title: request.title,
      description: request.description,
      category: request.category,
      assetCategoryId: request.assetCategoryId,
      version: 1,
      status: ProcedureStatus.Draft,
      createdBy: request.createdBy,
      createdAt: new Date(),
      estimatedDurationMinutes: request.estimatedDurationMinutes || 0,
      requiredTools: request.requiredTools || [],
      safetyWarnings: request.safetyWarnings || [],
      tags: request.tags || [],
    };

    const savedProcedure = await this.procedureRepository.create(procedure);

    if (request.steps && request.steps.length > 0) {
      for (let i = 0; i < request.steps.length; i++) {
        const stepRequest = request.steps[i];
        const step: ProcedureStep = {
          id: '',
          tenantId,
          procedureId: savedProcedure.id,
          sequenceOrder: i + 1,
          title: stepRequest.title,
          instruction: stepRequest.instruction,
          photoUrls: stepRequest.photoUrls || [],
          videoUrl: stepRequest.videoUrl,
          warningText: stepRequest.warningText,
          estimatedMinutes: stepRequest.estimatedMinutes || 0,
          requiresPhoto: stepRequest.requiresPhoto || false,
          requiresSignoff: stepRequest.requiresSignoff || false,
        };
        await this.procedureRepository.createStep(step);
      }
    }

    return savedProcedure;
  }

  async listProcedures(): Promise<Procedure[]> {
    return this.procedureRepository.findByTenant(this.tenantId);
  }

  async getProcedureById(id: string): Promise<Procedure & { steps: ProcedureStep[] }> {
    const tenantId = this.tenantId;
    const procedure = await this.procedureRepository.findById(tenantId, id);
    if (!procedure) {
      throw new EntityNotFoundError('Procedure', id);
    }
    const steps = await this.procedureRepository.findStepsByProcedure(tenantId, id);
    return { ...procedure, steps };
  }

  async publishProcedure(id: string): Promise<Procedure> {
    const tenantId = this.tenantId;
    const procedure = await this.procedureRepository.findById(tenantId, id);
    if (!procedure) {
      throw new EntityNotFoundError('Procedure', id);
    }
    return this.procedureRepository.publish(tenantId, id);
  }

  async archiveProcedure(id: string): Promise<Procedure> {
    const tenantId = this.tenantId;
    const procedure = await this.procedureRepository.findById(tenantId, id);
    if (!procedure) {
      throw new EntityNotFoundError('Procedure', id);
    }
    return this.procedureRepository.archive(tenantId, id);
  }

  async recordDeviation(procedureId: string, dto: RecordDeviationDto): Promise<ProcedureDeviation> {
    const tenantId = this.tenantId;
    const procedure = await this.procedureRepository.findById(tenantId, procedureId);
    if (!procedure) {
      throw new EntityNotFoundError('Procedure', procedureId);
    }

    const entity = this.deviationRepo.create({
      tenantId,
      procedureId,
      procedureStepId: dto.procedureStepId,
      workOrderId: dto.workOrderId,
      reportedBy: dto.reportedBy,
      reason: dto.reason,
      description: dto.description,
      correctionTaken: dto.correctionTaken,
      capaId: dto.capaId,
      occurredAt: dto.occurredAt ?? new Date(),
    });
    const saved = await this.deviationRepo.save(entity);

    await this.deviationRepo.query(
      `UPDATE procedures SET deviation_count = deviation_count + 1, last_deviation_at = $1 WHERE id = $2`,
      [saved.occurredAt, procedureId],
    );

    return {
      id: saved.id,
      tenantId: saved.tenantId,
      procedureId: saved.procedureId,
      procedureStepId: saved.procedureStepId,
      workOrderId: saved.workOrderId,
      reportedBy: saved.reportedBy,
      reason: saved.reason,
      description: saved.description,
      correctionTaken: saved.correctionTaken,
      capaId: saved.capaId,
      occurredAt: saved.occurredAt,
      createdAt: saved.createdAt,
    };
  }

  async getDeviations(procedureId: string): Promise<ProcedureDeviation[]> {
    const tenantId = this.tenantId;
    const procedure = await this.procedureRepository.findById(tenantId, procedureId);
    if (!procedure) {
      throw new EntityNotFoundError('Procedure', procedureId);
    }

    const rows = await this.deviationRepo.find({
      where: { tenantId, procedureId },
      order: { occurredAt: 'DESC' },
    });

    return rows.map((r) => ({
      id: r.id,
      tenantId: r.tenantId,
      procedureId: r.procedureId,
      procedureStepId: r.procedureStepId,
      workOrderId: r.workOrderId,
      reportedBy: r.reportedBy,
      reason: r.reason,
      description: r.description,
      correctionTaken: r.correctionTaken,
      capaId: r.capaId,
      occurredAt: r.occurredAt,
      createdAt: r.createdAt,
    }));
  }
}
