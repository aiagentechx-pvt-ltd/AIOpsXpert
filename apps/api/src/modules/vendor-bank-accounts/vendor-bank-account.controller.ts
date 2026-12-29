import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ConfirmVendorBankAccountRequest,
  EnterVendorBankAccountRequest,
  VendorBankAccountResponse,
  VendorBankAccountsResponse,
} from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { VendorBankAccountService } from './vendor-bank-account.service';

/** The permission is on the class, so a route added here later is protected without having to remember its own decorator. */
@Controller('masters/procurement/vendors/:vendorId/bank-accounts')
@RequirePermissions('settings:manage')
export class VendorBankAccountController {
  constructor(private readonly bankAccountService: VendorBankAccountService) {}

  @Get()
  find(@Param('vendorId') vendorId: string): Promise<VendorBankAccountsResponse> {
    return this.bankAccountService.find(vendorId);
  }

  @Post()
  enter(@Param('vendorId') vendorId: string, @Body() request: EnterVendorBankAccountRequest): Promise<VendorBankAccountResponse> {
    return this.bankAccountService.enter(vendorId, request);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @Param('vendorId') vendorId: string,
    @Param('id') id: string,
    @Body() { accountLastFour }: ConfirmVendorBankAccountRequest,
  ): Promise<VendorBankAccountResponse> {
    return this.bankAccountService.confirm({ vendorId, id, accountLastFour });
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(@Param('vendorId') vendorId: string, @Param('id') id: string): Promise<VendorBankAccountResponse> {
    return this.bankAccountService.reject(vendorId, id);
  }
}
