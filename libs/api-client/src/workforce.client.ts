import { BaseApiClient } from './base.client';

export class WorkforceClient extends BaseApiClient {
  public static readonly BASE_PATH = 'workforce';
  public static readonly MASTERS_BASE_PATH = 'masters';
  public static readonly ROUTES = {
    USERS: 'users',
    USER_BY_ID: 'users/:id',
    POOLS: 'pools',
    SESSIONS: 'sessions',
    AVAILABILITY: 'availability',
    ASSIGN: 'availability/assign',
    UTILISATION: 'utilisation',
    DESIGNATIONS: 'designations',
    DESIGNATION_BY_ID: 'designations/:id',
    SKILLS: 'skills',
    ASSIGNMENT_RULES: 'assignment-rules',
    ASSIGNMENT_RULE_BY_ID: 'assignment-rules/:id',
    ASSIGNMENT_RULE_TOGGLE: 'assignment-rules/:id/toggle',
    ASSIGNMENT_RULES_REORDER: 'assignment-rules/reorder',
  } as const;

  async listUsers(): Promise<any[]> {
    return this.get<any[]>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.USERS}`);
  }

  async getUser(id: string): Promise<any> {
    return this.get<any>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.USER_BY_ID.replace(':id', id)}`);
  }

  async createUser(data: any): Promise<any> {
    return this.post<any>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.USERS}`, data);
  }

  async listPools(): Promise<any[]> {
    return this.get<any[]>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.POOLS}`);
  }

  async listActiveSessions(): Promise<any[]> {
    return this.get<any[]>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.SESSIONS}`);
  }

  async getAvailability(params?: { status?: string; skill?: string; sortBy?: string }): Promise<any[]> {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null) as [string, string][]).toString() : '';
    return this.get<any[]>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.AVAILABILITY}${qs}`);
  }

  async manualAssign(userId: string, woTaskId: string): Promise<any> {
    return this.post<any>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.ASSIGN}`, { userId, woTaskId });
  }

  async getUtilisationMetrics(): Promise<any> {
    return this.get<any>(`/${WorkforceClient.BASE_PATH}/${WorkforceClient.ROUTES.UTILISATION}`);
  }

  // Master Data (Designations, Skills, Assignment Rules)
  async listDesignations(): Promise<any[]> {
    return this.get<any[]>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.DESIGNATIONS}`);
  }

  async createDesignation(data: any): Promise<any> {
    return this.post<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.DESIGNATIONS}`, data);
  }

  async updateDesignation(id: string, data: any): Promise<any> {
    return this.patch<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.DESIGNATION_BY_ID.replace(':id', id)}`, data);
  }

  async listSkills(): Promise<any[]> {
    return this.get<any[]>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.SKILLS}`);
  }

  async createSkill(data: any): Promise<any> {
    return this.post<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.SKILLS}`, data);
  }

  async listAssignmentRules(): Promise<any> {
    return this.get<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.ASSIGNMENT_RULES}`);
  }

  async createAssignmentRule(data: any): Promise<any> {
    return this.post<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.ASSIGNMENT_RULES}`, data);
  }

  async updateAssignmentRule(id: string, data: any): Promise<any> {
    return this.patch<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.ASSIGNMENT_RULE_BY_ID.replace(':id', id)}`, data);
  }

  async deleteAssignmentRule(id: string): Promise<any> {
    return this.delete<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.ASSIGNMENT_RULE_BY_ID.replace(':id', id)}`);
  }

  async toggleAssignmentRule(id: string, isActive: boolean): Promise<any> {
    return this.patch<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.ASSIGNMENT_RULE_TOGGLE.replace(':id', id)}`, { isActive });
  }

  async reorderAssignmentRules(ruleIds: string[]): Promise<any> {
    return this.post<any>(`/${WorkforceClient.MASTERS_BASE_PATH}/${WorkforceClient.ROUTES.ASSIGNMENT_RULES_REORDER}`, { ruleIds });
  }
}
