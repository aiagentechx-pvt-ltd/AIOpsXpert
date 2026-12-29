import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ConnectedPayoutAccountResponse,
  ConnectPayoutAccountRequest,
  NoPayoutAccountResponse,
  PayoutAccountResponse,
} from '@aiopsxpert/api-contracts';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { PayoutAccountService } from './payout-account.service';

/** The permission is on the class, so a route added here later is protected without having to remember its own decorator. */
@Controller('payouts/account')
@RequirePermissions('settings:manage')
export class PayoutAccountController {
  constructor(private readonly payoutAccountService: PayoutAccountService) {}

  @Get()
  find(): Promise<PayoutAccountResponse | NoPayoutAccountResponse> {
    return this.payoutAccountService.find();
  }

  /** The answer holds the webhook secret, so `no-store` keeps it out of every cache, also that of IdempotencyMiddleware. */
  @Post()
  @Header('Cache-Control', 'no-store')
  connect(@Body() request: ConnectPayoutAccountRequest): Promise<ConnectedPayoutAccountResponse> {
    return this.payoutAccountService.connect(request);
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  test(): Promise<PayoutAccountResponse> {
    return this.payoutAccountService.test();
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(): Promise<void> {
    return this.payoutAccountService.remove();
  }
}
