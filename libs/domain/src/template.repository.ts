import { ChecklistTemplate, TaskTemplate } from './index';

export interface TemplateRepository {
  findAllChecklistTemplates(tenantId: string): Promise<ChecklistTemplate[]>;
  saveChecklistTemplate(template: ChecklistTemplate): Promise<ChecklistTemplate>;
  
  findAllTaskTemplates(tenantId: string): Promise<TaskTemplate[]>;
  saveTaskTemplate(template: TaskTemplate): Promise<TaskTemplate>;
}

