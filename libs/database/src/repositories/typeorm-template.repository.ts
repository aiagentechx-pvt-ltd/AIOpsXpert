import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TemplateRepository, ChecklistTemplate, TaskTemplate } from '@aiopsxpert/domain';
import { ChecklistTemplateEntity, TaskTemplateEntity } from '../entities/task.entity';


@Injectable()
export class TypeOrmTemplateRepository implements TemplateRepository {
  constructor(
    @InjectRepository(ChecklistTemplateEntity)
    private readonly checklistRepo: Repository<ChecklistTemplateEntity>,
    @InjectRepository(TaskTemplateEntity)
    private readonly taskRepo: Repository<TaskTemplateEntity>
  ) {}

  async findAllChecklistTemplates(tenantId: string): Promise<ChecklistTemplate[]> {
    const entities = await this.checklistRepo.find({ where: { tenantId, isDeleted: false } });
    return entities.map(e => this.mapToChecklistDomain(e));
  }

  async saveChecklistTemplate(template: ChecklistTemplate): Promise<ChecklistTemplate> {
    const entity = this.mapToChecklistEntity(template);
    const saved = await this.checklistRepo.save(entity);
    return this.mapToChecklistDomain(saved);
  }

  async findAllTaskTemplates(tenantId: string): Promise<TaskTemplate[]> {
    const entities = await this.taskRepo.find({ where: { tenantId, isDeleted: false } });
    return entities.map(e => this.mapToTaskDomain(e));
  }

  async saveTaskTemplate(template: TaskTemplate): Promise<TaskTemplate> {
    const entity = this.mapToTaskEntity(template);
    const saved = await this.taskRepo.save(entity);
    return this.mapToTaskDomain(saved);
  }

  private mapToChecklistDomain(entity: ChecklistTemplateEntity): ChecklistTemplate {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      categoryId: entity.categoryId,
      operationType: entity.operationType as any
    };
  }

  private mapToChecklistEntity(domain: ChecklistTemplate): ChecklistTemplateEntity {
    const entity = new ChecklistTemplateEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.categoryId = domain.categoryId;
    entity.operationType = domain.operationType;
    return entity;
  }

  private mapToTaskDomain(entity: TaskTemplateEntity): TaskTemplate {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      checklistTemplateId: entity.checklistTemplateId,
      name: entity.name,
      description: entity.description,
      slaMinutes: entity.slaMinutes,
      assignedRole: entity.assignedRole,
      estimatedDurationMinutes: entity.estimatedDurationMinutes,
      isMandatory: entity.isMandatory,
      groupId: entity.groupId,
      sequenceOrder: entity.sequenceOrder
    };
  }

  private mapToTaskEntity(domain: TaskTemplate): TaskTemplateEntity {
    const entity = new TaskTemplateEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.checklistTemplateId = domain.checklistTemplateId;
    entity.name = domain.name;
    entity.description = domain.description;
    entity.slaMinutes = domain.slaMinutes;
    entity.assignedRole = domain.assignedRole;
    entity.estimatedDurationMinutes = domain.estimatedDurationMinutes;
    entity.isMandatory = domain.isMandatory;
    entity.groupId = domain.groupId;
    entity.sequenceOrder = domain.sequenceOrder;
    return entity;
  }
}

