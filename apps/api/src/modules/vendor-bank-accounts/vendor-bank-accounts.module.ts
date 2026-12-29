import { Module, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import {
  AppDataSource,
  ServiceContractEntity,
  TypeOrmProcurementRepository,
  TypeOrmUnitOfWork,
  TypeOrmVendorBankAccountRepository,
  VendorBankAccountEntity,
  VendorEntity,
} from '@aiopsxpert/database';
import { PROCUREMENT_REPOSITORY, TenantContext, UNIT_OF_WORK, VENDOR_BANK_ACCOUNT_REPOSITORY } from '@aiopsxpert/domain';
import { AiModule } from '../ai/ai.module';
import { AuditModule } from '../audit/audit.module';
import { VendorBankAccountController } from './vendor-bank-account.controller';
import { VendorBankAccountService } from './vendor-bank-account.service';

/** The bank accounts that vendors are paid to. `AiModule` provides the KMS client that encrypts the numbers. */
@Module({
  imports: [AiModule, AuditModule],
  controllers: [VendorBankAccountController],
  providers: [
    VendorBankAccountService,
    {
      provide: VENDOR_BANK_ACCOUNT_REPOSITORY,
      useFactory: () => new TypeOrmVendorBankAccountRepository(AppDataSource.getRepository(VendorBankAccountEntity)),
    },
    {
      provide: PROCUREMENT_REPOSITORY,
      useFactory: () =>
        new TypeOrmProcurementRepository(
          AppDataSource.getRepository(VendorEntity),
          AppDataSource.getRepository(ServiceContractEntity),
        ),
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
export class VendorBankAccountsModule {}
