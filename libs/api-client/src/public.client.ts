import { BaseApiClient } from './base.client';
import { CreateWorkRequestRequest } from '@aiopsxpert/api-contracts';

export class PublicClient extends BaseApiClient {
  public static readonly BASE_PATH = 'work-requests';
  public static readonly ROUTES = {
    PUBLIC: 'public',
  } as const;

  /**
   * Submit a work request from a public portal.
   * Requires the public access token in headers.
   */
  async submitWorkRequest(dto: CreateWorkRequestRequest, publicToken: string) {
    return this.post(`/${PublicClient.BASE_PATH}/${PublicClient.ROUTES.PUBLIC}`, dto, {
      headers: {
        'x-public-token': publicToken
      }
    });
  }
}
