import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import {
  AppDataSource,
  TenantPayoutAccountEntity,
  TypeOrmPayoutAccountRepository,
  TypeOrmUnitOfWork,
} from '@aiopsxpert/database';
import { PAYOUT_ACCOUNT_REPOSITORY, TenantContext, UNIT_OF_WORK } from '@aiopsxpert/domain';
import { AiModule } from '../ai/ai.module';
import { AuditModule } from '../audit/audit.module';
import { PayoutAccountController } from './payout-account.controller';
import { PayoutAccountService } from './payout-account.service';

/** Pays vendors from the tenant's own RazorpayX account. `AiModule` provides the KMS client that encrypts its keys. */
@Module({
  imports: [AiModule, AuditModule],
  controllers: [PayoutAccountController],
  providers: [
    PayoutAccountService,
    {
      provide: PAYOUT_ACCOUNT_REPOSITORY,
      useFactory: () => new TypeOrmPayoutAccountRepository(AppDataSource.getRepository(TenantPayoutAccountEntity)),
    },
    { provide: UNIT_OF_WORK, useFactory: () => new TypeOrmUnitOfWork(AppDataSource) },
    {
      provide: TenantContext,
      scope: Scope.REQUEST,
      useFactory: (request: { tenantContext: TenantContext }) => request.tenantContext,
      inject: [REQUEST],
    },
  ],
})
export class PayoutsModule {}
