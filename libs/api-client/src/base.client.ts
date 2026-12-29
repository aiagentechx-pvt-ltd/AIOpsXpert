import { readApiRequestError } from './api-request.error';

export interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, string>;
}

/** An answer without content, such as a 204, has no JSON to read: it gives `undefined`, so type such a call as `void`. */
function parseAnswer(text: string) {
  return text ? JSON.parse(text) : undefined;
}

export class BaseApiClient {
  private baseUrl: string;
  private tenantId: string = '';
  private authToken?: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  }

  setTenantId(tenantId: string) {
    this.tenantId = tenantId;
  }

  /** Without a token, requests carry no `Authorization` header. */
  setAuthToken(token: string | undefined) {
    this.authToken = token;
  }

  protected async request<T>(path: string, method: string = 'GET', body?: any, options?: RequestOptions): Promise<T> {
    const fullPath = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const url = new URL(fullPath, 'http://dummybase');

    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const finalUrl = fullPath.startsWith('/') ? url.pathname + url.search : url.toString();

    let currentToken = this.authToken;
    let currentTenantId = this.tenantId;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-tenant-id': currentTenantId,
      ...options?.headers,
    };

    if (currentToken) {
      headers['Authorization'] = `Bearer ${currentToken}`;
    }

    const response = await fetch(finalUrl, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      throw await readApiRequestError(response);
    }

    return parseAnswer(await response.text());
  }

  async getBlob(path: string, options?: RequestOptions): Promise<Blob> {
    const fullPath = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const url = new URL(fullPath, 'http://dummybase');

    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const finalUrl = fullPath.startsWith('/') ? url.pathname + url.search : url.toString();

    let currentToken = this.authToken;
    let currentTenantId = this.tenantId;

    const headers: Record<string, string> = {
      'x-tenant-id': currentTenantId,
      ...options?.headers,
    };

    if (currentToken) {
      headers['Authorization'] = `Bearer ${currentToken}`;
    }

    const response = await fetch(finalUrl, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      throw await readApiRequestError(response);
    }

    return response.blob();
  }

  async get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, 'GET', undefined, options);
  }

  async post<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, 'POST', body, options);
  }

  async patch<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, 'PATCH', body, options);
  }

  async put<T>(path: string, body?: any, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, 'PUT', body, options);
  }

  async delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, 'DELETE', undefined, options);
  }
}
