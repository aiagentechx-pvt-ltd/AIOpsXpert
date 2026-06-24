import { BaseApiClient } from './base.client';

export class ProcedureClient extends BaseApiClient {
  public static readonly BASE_PATH = 'procedures';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    PUBLISH: ':id/publish',
    ARCHIVE: ':id/archive',
  } as const;

  async listProcedures(): Promise<any[]> {
    return this.get<any[]>(`/${ProcedureClient.BASE_PATH}${ProcedureClient.ROUTES.LIST}`);
  }

  async getProcedureById(id: string): Promise<any> {
    return this.get<any>(`/${ProcedureClient.BASE_PATH}/${ProcedureClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createProcedure(data: any): Promise<any> {
    return this.post(`/${ProcedureClient.BASE_PATH}${ProcedureClient.ROUTES.CREATE}`, data);
  }

  async publishProcedure(id: string): Promise<any> {
    return this.post(`/${ProcedureClient.BASE_PATH}/${ProcedureClient.ROUTES.PUBLISH.replace(':id', id)}`, {});
  }

  async archiveProcedure(id: string): Promise<any> {
    return this.post(`/${ProcedureClient.BASE_PATH}/${ProcedureClient.ROUTES.ARCHIVE.replace(':id', id)}`, {});
  }
}
