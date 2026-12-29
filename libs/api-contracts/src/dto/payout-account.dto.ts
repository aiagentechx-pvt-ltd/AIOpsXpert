import { Matches, MaxLength } from 'class-validator';

export class ConnectPayoutAccountRequest {
  @Matches(/^rzp_(test|live)_[A-Za-z0-9]{1,64}$/, { message: 'keyId must be a RazorpayX key id, such as rzp_test_AbC123' })
  keyId!: string;

  @Matches(/^\S+$/, { message: 'keySecret must not be empty or contain spaces' })
  @MaxLength(255)
  keySecret!: string;

  /** Has at least five characters, so that the last four never show all of it. */
  @Matches(/^[A-Za-z0-9]{5,35}$/, { message: 'accountNumber must have 5 to 35 letters or digits' })
  accountNumber!: string;
}

export interface NoPayoutAccountResponse {
  connected: false;
  /** What the tenant adds to the allowlist of its RazorpayX account, before it connects. */
  serverAddresses: string[];
}

export interface PayoutAccountResponse {
  connected: true;
  id: string;
  keyId: string;
  /** No real money moves in test mode. */
  mode: 'test' | 'live';
  accountLastFour: string;
  testedAt?: Date;
  webhookPath: string;
  serverAddresses: string[];
}

/** The only answer that holds the webhook secret. */
export interface ConnectedPayoutAccountResponse extends PayoutAccountResponse {
  webhookSecret: string;
}
