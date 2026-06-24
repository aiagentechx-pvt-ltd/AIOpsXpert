import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TenantContext } from '@aiopsxpert/domain';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    const tenantContext = request.tenantContext as TenantContext;
    return tenantContext?.userId ?? '';
  },
);
