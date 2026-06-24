import { Injectable, Inject } from '@nestjs/common';
import { TEMPLATE_REPOSITORY, TemplateRepository, ChecklistTemplate, TaskTemplate, TenantContext } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class TemplateService {
  constructor(
    @Inject(TEMPLATE_REPOSITORY)
    private readonly templateRepository: TemplateRepository,
    private readonly tenantContext: TenantContext
  ) {}

  private get tenantId(): string {
    return this.tenantContext.tenantId;
  }

  async listChecklistTemplates(): Promise<ChecklistTemplate[]> {
    return this.templateRepository.findAllChecklistTemplates(this.tenantId);
  }

  async createChecklistTemplate(data: any): Promise<ChecklistTemplate> {
    return this.templateRepository.saveChecklistTemplate({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId
    } as ChecklistTemplate);

  }

  async listTaskTemplates(): Promise<TaskTemplate[]> {
    return this.templateRepository.findAllTaskTemplates(this.tenantId);
  }

  async createTaskTemplate(data: any): Promise<TaskTemplate> {
    return this.templateRepository.saveTaskTemplate({
      ...data,
      id: uuidv4(),
      tenantId: this.tenantId
    } as TaskTemplate);

  }
}
