import { Matches } from 'class-validator';
import { VendorBankAccountStatus } from '@aiopsxpert/domain';

const ACCOUNT_NUMBER = /^[A-Za-z0-9]{5,35}$/;
const HOLDER_NAME_RULE =
  'holderName must have 3 to 120 characters: letters a to z, digits, spaces and ’ - _ / ( ) . and must end with a letter, a digit or a full stop';

export class EnterVendorBankAccountRequest {
  /** The bank refuses other characters. A straight apostrophe is stored as `’`; nothing else is changed. */
  @Matches(/^[A-Za-z0-9 '’\-_/().]{2,119}[A-Za-z0-9.]$/, { message: HOLDER_NAME_RULE })
  holderName!: string;

  /** Stored in capital letters. */
  @Matches(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, { message: 'ifsc must be four letters, a zero and six letters or digits' })
  ifsc!: string;

  /** Has at least five characters, so that the last four never show all of it. */
  @Matches(ACCOUNT_NUMBER, { message: 'accountNumber must have 5 to 35 letters or digits' })
  accountNumber!: string;

  @Matches(ACCOUNT_NUMBER, { message: 'accountNumberAgain must have 5 to 35 letters or digits' })
  accountNumberAgain!: string;
}

export class ConfirmVendorBankAccountRequest {
  /** Typed by the second admin from the vendor's paper. */
  @Matches(/^[A-Za-z0-9]{4}$/, { message: 'accountLastFour must be the last four letters or digits of the account number' })
  accountLastFour!: string;
}

export interface VendorBankAccountResponse {
  id: string;
  holderName: string;
  ifsc: string;
  status: VendorBankAccountStatus;
  /** Only for the active account: the second admin must type the digits of a pending one. */
  accountLastFour?: string;
  enteredBy: string;
  decidedBy?: string;
  /** False for the person who entered the account, and when it is not pending. */
  canConfirm: boolean;
}

export interface VendorBankAccountsResponse {
  active: VendorBankAccountResponse | null;
  pending: VendorBankAccountResponse | null;
}
