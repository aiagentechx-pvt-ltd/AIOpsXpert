import { BaseApiClient } from './base.client';

export class TemplateClient extends BaseApiClient {
  public static readonly BASE_PATH = 'masters/templates';
  public static readonly ROUTES = {
    LIST_CHECKLISTS: 'checklists',
    CREATE_CHECKLIST: 'checklists',
    LIST_TASKS: 'tasks',
    CREATE_TASK: 'tasks',
  } as const;

  async listChecklistTemplates(): Promise<any[]> {
    const data = await this.get<any>(`/${TemplateClient.BASE_PATH}/${TemplateClient.ROUTES.LIST_CHECKLISTS}`);
    return Array.isArray(data) ? data : (data?.data ?? []);
  }

  async createChecklistTemplate(data: any): Promise<any> {
    return this.post<any>(`/${TemplateClient.BASE_PATH}/${TemplateClient.ROUTES.CREATE_CHECKLIST}`, data);
  }

  async listTaskTemplates(): Promise<any[]> {
    const data = await this.get<any>(`/${TemplateClient.BASE_PATH}/${TemplateClient.ROUTES.LIST_TASKS}`);
    return Array.isArray(data) ? data : (data?.data ?? []);
  }

  async createTaskTemplate(data: any): Promise<any> {
    return this.post<any>(`/${TemplateClient.BASE_PATH}/${TemplateClient.ROUTES.CREATE_TASK}`, data);
  }
}
