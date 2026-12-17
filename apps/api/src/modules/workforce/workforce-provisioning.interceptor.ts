import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { from, Observable, switchMap } from 'rxjs';
import { TenantContext } from '@aiopsxpert/domain';
import { WorkforceProvisioningService } from './workforce-provisioning.service';

/**
 * Global interceptor (runs after the auth guards): links the authenticated IAM
 * user to an MMS workforce record before the handler runs, so a technician's
 * first call already finds their workforce record. Delivery-layer glue only;
 * the decision lives in WorkforceProvisioningService / libs/assignment.
 */
@Injectable()
export class WorkforceProvisioningInterceptor implements NestInterceptor {
  constructor(private readonly provisioning: WorkforceProvisioningService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const tenantContext = context.switchToHttp().getRequest()?.tenantContext as TenantContext | undefined;
    return from(this.provisioning.ensureFromContext(tenantContext)).pipe(switchMap(() => next.handle()));
  }
}
