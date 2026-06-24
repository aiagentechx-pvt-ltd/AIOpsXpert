import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { Request } from 'express';
import { API_KEY_REPOSITORY, ApiKeyRepository, ApiKey, ApiKeyScope } from '@aiopsxpert/domain';
import * as crypto from 'crypto';

export interface ApiKeyContext {
  tenantId: string;
  scope: ApiKeyScope;
  keyId: string;
}

declare module 'express' {
  interface Request {
    apiKeyContext?: ApiKeyContext;
  }
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    @Inject(API_KEY_REPOSITORY)
    private readonly apiKeyRepository: ApiKeyRepository
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const apiKeyHeader = request.header('x-api-key');

    if (!apiKeyHeader) {
      throw new UnauthorizedException('API key is missing');
    }

    const keyHash = crypto.createHash('sha256').update(apiKeyHeader).digest('hex');
    const apiKey = await this.apiKeyRepository.findByHash(keyHash);

    if (!apiKey || !apiKey.isActive) {
      throw new UnauthorizedException('Invalid or inactive API key');
    }

    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      throw new UnauthorizedException('API key has expired');
    }

    // Attach context for downstream use
    request.apiKeyContext = {
      tenantId: apiKey.tenantId,
      scope: apiKey.scope,
      keyId: apiKey.id,
    };

    // Update last used timestamp in the background
    this.apiKeyRepository.updateLastUsed(apiKey.tenantId, apiKey.id).catch(() => {
      // Fire-and-forget: lastUsedAt update failure is non-critical
    });

    return true;
  }
}
