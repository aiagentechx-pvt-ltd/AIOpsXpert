import {
  ConnectedPayoutAccountResponse,
  ConnectPayoutAccountRequest,
  NoPayoutAccountResponse,
  PayoutAccountResponse,
} from '@aiopsxpert/api-contracts';
import { BaseApiClient } from './base.client';

const ACCOUNT_PATH = '/payouts/account';

/** Not `BaseResponse`, whose `data` is optional: a failed request throws in the base client, so `data` is always here. */
interface AccountEnvelope<TAccount> {
  data: TAccount;
}

/** The account the tenant pays its vendors from. Every call needs the `settings:manage` permission. */
export class PayoutClient extends BaseApiClient {
  async findAccount(): Promise<PayoutAccountResponse | NoPayoutAccountResponse> {
    const response = await this.get<AccountEnvelope<PayoutAccountResponse | NoPayoutAccountResponse>>(ACCOUNT_PATH);
    return response.data;
  }

  /** Replaces an earlier account. No later answer holds the webhook secret again. */
  async connectAccount(account: ConnectPayoutAccountRequest): Promise<ConnectedPayoutAccountResponse> {
    const response = await this.post<AccountEnvelope<ConnectedPayoutAccountResponse>>(ACCOUNT_PATH, account);
    return response.data;
  }

  async testAccount(): Promise<PayoutAccountResponse> {
    const response = await this.post<AccountEnvelope<PayoutAccountResponse>>(`${ACCOUNT_PATH}/test`);
    return response.data;
  }

  removeAccount(): Promise<void> {
    return this.delete<void>(ACCOUNT_PATH);
  }
}
