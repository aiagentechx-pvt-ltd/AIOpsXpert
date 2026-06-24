import { BaseApiClient, RequestOptions } from './base.client';
import { CreateInvoiceRequest, SubmitInvoiceRequest, ApproveInvoiceRequest, RejectInvoiceRequest } from '@aiopsxpert/api-contracts';

export class InvoiceClient extends BaseApiClient {
  public static readonly BASE_PATH = 'invoices';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':id',
    CREATE: '',
    SUBMIT: ':id/submit',
    APPROVE: ':id/approve',
    REJECT: ':id/reject',
  } as const;

  async listInvoices(params?: { status?: string; vendorId?: string }, options?: RequestOptions) {
    return this.get<any>(`/${InvoiceClient.BASE_PATH}${InvoiceClient.ROUTES.LIST}`, { ...options, params: params as any });
  }

  async getInvoice(id: string, options?: RequestOptions) {
    return this.get<any>(`/${InvoiceClient.BASE_PATH}/${InvoiceClient.ROUTES.GET_ONE.replace(':id', id)}`, options);
  }

  async createInvoice(body: CreateInvoiceRequest, options?: RequestOptions) {
    return this.post<any>(`/${InvoiceClient.BASE_PATH}${InvoiceClient.ROUTES.CREATE}`, body, options);
  }

  async submitInvoice(id: string, body: SubmitInvoiceRequest, options?: RequestOptions) {
    return this.post<any>(`/${InvoiceClient.BASE_PATH}/${InvoiceClient.ROUTES.SUBMIT.replace(':id', id)}`, body, options);
  }

  async approveInvoice(id: string, body: ApproveInvoiceRequest, options?: RequestOptions) {
    return this.post<any>(`/${InvoiceClient.BASE_PATH}/${InvoiceClient.ROUTES.APPROVE.replace(':id', id)}`, body, options);
  }

  async rejectInvoice(id: string, body: RejectInvoiceRequest, options?: RequestOptions) {
    return this.post<any>(`/${InvoiceClient.BASE_PATH}/${InvoiceClient.ROUTES.REJECT.replace(':id', id)}`, body, options);
  }
}
