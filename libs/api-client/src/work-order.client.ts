import { BaseApiClient } from './base.client';
import { BaseResponse } from '@aiopsxpert/api-contracts';
import { WorkOrder, WorkOrderHistory, WoTask } from '@aiopsxpert/domain';

/**
 * One work order with its tasks and history, from `GET /work-orders/:id`.
 * The domain types say `Date`, but dates arrive as ISO strings: wrap them in `new Date(...)` before use.
 */
export interface WorkOrderDetail extends WorkOrder {
  tasks: WoTask[];
  history: WorkOrderHistory[];
  /** Absent when no breakdown reason is recorded. */
  breakdownReasonName?: string;
}

export class WorkOrderClient extends BaseApiClient {
  public static readonly BASE_PATH = 'work-orders';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    GET_ASSET_QR: 'qr/:assetId',
    LIST_TASKS: ':workOrderId/tasks',
    GENERATE_TASKS: ':workOrderId/tasks/generate',
    APPROVE: ':workOrderId/approve',
    REVIEW: ':workOrderId/review',
    REOPEN: ':workOrderId/reopen',
    ASSIGN: ':workOrderId/assign',
  } as const;

  // Since tasks have their own prefix but are inside WorkOrderClient
  public static readonly TASKS_BASE_PATH = 'tasks';
  public static readonly TASKS_ROUTES = {
    ASSIGN: ':taskId/assign',
    REASSIGN: ':taskId/reassign',
    BULK_REASSIGN: 'bulk-reassign',
    UNABLE_TO_FIX: 'unable-to-fix',
    ASSIGNED: 'assigned/:userId'
  } as const;

  async listWorkOrders(params?: { assetId?: string; createdBy?: string }): Promise<any[]> {
    const queryParams = new URLSearchParams();
    if (params?.assetId) queryParams.append('assetId', params.assetId);
    if (params?.createdBy) queryParams.append('createdBy', params.createdBy);
    const queryString = queryParams.toString();
    return this.get<any[]>(`/${WorkOrderClient.BASE_PATH}${WorkOrderClient.ROUTES.LIST}${queryString ? `?${queryString}` : ''}`);
  }

  /** Returns the API's whole response, which the work-order page already unwraps; the work order is in `data`. */
  async getWorkOrder(id: string): Promise<BaseResponse<WorkOrderDetail>> {
    return this.get<BaseResponse<WorkOrderDetail>>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.GET_ONE.replace(':id', id)}`);
  }

  async createWorkOrder(data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.BASE_PATH}${WorkOrderClient.ROUTES.CREATE}`, data);
  }

  async getAssetQrView(assetId: string): Promise<any> {
    return this.get<any>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.GET_ASSET_QR.replace(':assetId', assetId)}`);
  }

  async listTasks(workOrderId: string): Promise<any[]> {
    return this.get<any[]>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.LIST_TASKS.replace(':workOrderId', workOrderId)}`);
  }

  async generateTasks(workOrderId: string, data?: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.GENERATE_TASKS.replace(':workOrderId', workOrderId)}`, data || {});
  }

  async approveWorkOrder(workOrderId: string, data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.APPROVE.replace(':workOrderId', workOrderId)}`, data);
  }

  async reviewWorkOrder(workOrderId: string, data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.REVIEW.replace(':workOrderId', workOrderId)}`, data);
  }

  async reopenWorkOrder(workOrderId: string, data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.REOPEN.replace(':workOrderId', workOrderId)}`, data);
  }

  async assignWorkOrder(workOrderId: string, data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.BASE_PATH}/${WorkOrderClient.ROUTES.ASSIGN.replace(':workOrderId', workOrderId)}`, data);
  }

  async assignTask(taskId: string, data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.TASKS_BASE_PATH}/${WorkOrderClient.TASKS_ROUTES.ASSIGN.replace(':taskId', taskId)}`, data);
  }

  async reassignTask(taskId: string, data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.TASKS_BASE_PATH}/${WorkOrderClient.TASKS_ROUTES.REASSIGN.replace(':taskId', taskId)}`, data);
  }

  async bulkReassignTasks(data: any): Promise<any> {
    return this.post<any>(`/${WorkOrderClient.TASKS_BASE_PATH}/${WorkOrderClient.TASKS_ROUTES.BULK_REASSIGN}`, data);
  }

  async getUnableToFixTasks(): Promise<any[]> {
    return this.get<any[]>(`/${WorkOrderClient.TASKS_BASE_PATH}/${WorkOrderClient.TASKS_ROUTES.UNABLE_TO_FIX}`);
  }

  async getAssignedTasks(userId: string): Promise<any[]> {
    return this.get<any[]>(`/${WorkOrderClient.TASKS_BASE_PATH}/${WorkOrderClient.TASKS_ROUTES.ASSIGNED.replace(':userId', userId)}`);
  }
}

