import { isRecord } from '@aiopsxpert/utils';

const RAZORPAY_API = 'https://api.razorpay.com/v1';
const TIME_LIMIT_MS = 15_000;
const NARRATION_MAX_LENGTH = 30;
const NARRATION_FALLBACK = 'Vendor bill';
/** Client error statuses after which the payout may still exist: timeout, conflict, too many requests. */
const UNCERTAIN_STATUSES = [408, 409, 429];
/** Five digits or more, also with spaces or dashes between them: it may be an account number. */
const LONG_NUMBER = /\d[\d -]{3,}\d/g;

/**
 * The provider has refused this call for certain, so this call created nothing. It says nothing about an
 * earlier call for the same payout: when that one had an unknown outcome, look the payout up.
 */
export class PayoutRefusedError extends Error {
  readonly name = 'PayoutRefusedError';
}

/** Nobody knows whether the provider has done what was asked. Look the payout up before you send another one. */
export class PayoutOutcomeUnknownError extends Error {
  readonly name = 'PayoutOutcomeUnknownError';
}

export interface VendorContactInput {
  vendorId: string;
  name: string;
}

export interface BankFundAccountInput {
  contactId: string;
  holderName: string;
  ifsc: string;
  accountNumber: string;
}

export interface PayoutInput {
  /** Our payout id. It is the idempotency key and the reference, so the same payout is never paid twice. */
  payoutId: string;
  fundAccountId: string;
  amountPaise: number;
  narration: string;
}

export interface ProviderPayout {
  id: string;
  /** Our payout id. */
  referenceId: string;
  /** The provider's word, for example `processing`. */
  status: string;
  amountPaise: number;
  /** Why the payout has this status, when the provider says so. */
  statusReason?: string;
}

interface ProviderCall {
  /** What the call does, for error texts. */
  action: string;
  method: 'GET' | 'POST';
  path: string;
  body?: Record<string, unknown>;
  headers?: Record<string, string>;
  /** An account number in the body, to hide when the provider repeats it. */
  vendorAccountNumber?: string;
}

interface ProviderAnswer {
  status: number;
  body: unknown;
}

/**
 * Talks to RazorpayX with the keys of one payout account. It never repeats a call on its own.
 * No error text, and no printed client, holds a key or a full account number.
 */
export class RazorpayPayoutClient {
  // `#` fields, because `private` ones are shown when the client is logged.
  readonly #keyId: string;
  readonly #keySecret: string;
  readonly #accountNumber: string;

  constructor(keyId: string, keySecret: string, accountNumber: string) {
    this.#keyId = keyId;
    this.#keySecret = keySecret;
    this.#accountNumber = accountNumber;
  }

  /** Reads one payout of the account. It moves no money. */
  async testConnection(): Promise<void> {
    await this.request({ action: 'test the connection', method: 'GET', path: this.payoutListPath({ count: '1' }) });
  }

  /** Returns the provider's id of the contact. */
  async createVendorContact(input: VendorContactInput): Promise<string> {
    const action = `create a contact for vendor ${input.vendorId}`;
    const answer = await this.request({
      action,
      method: 'POST',
      path: '/contacts',
      body: { name: input.name, type: 'vendor', reference_id: input.vendorId },
    });
    return readId(answer, action);
  }

  /** Returns the provider's id of the bank account. */
  async createBankFundAccount(input: BankFundAccountInput): Promise<string> {
    const action = `create a bank account for contact ${input.contactId}`;
    const answer = await this.request({
      action,
      method: 'POST',
      path: '/fund_accounts',
      body: {
        contact_id: input.contactId,
        account_type: 'bank_account',
        bank_account: { name: input.holderName, ifsc: input.ifsc, account_number: input.accountNumber },
      },
      vendorAccountNumber: input.accountNumber,
    });
    return readId(answer, action);
  }

  /**
   * Asks the provider to send the money. After a `PayoutOutcomeUnknownError` the money may be on its way:
   * look the payout up, and never send the same bill under another payout id before that is settled.
   */
  async createPayout(input: PayoutInput): Promise<ProviderPayout> {
    const action = `create payout ${input.payoutId}`;
    const answer = await this.request({
      action,
      method: 'POST',
      path: '/payouts',
      headers: { 'X-Payout-Idempotency': input.payoutId },
      body: {
        account_number: this.#accountNumber,
        fund_account_id: input.fundAccountId,
        amount: input.amountPaise,
        currency: 'INR',
        // One mode for every amount: RTGS is for large payouts only, and IMPS and UPI are for smaller ones.
        mode: 'NEFT',
        purpose: 'vendor bill',
        // A payout that waits for money could leave days later, so it fails at once instead.
        queue_if_low_balance: false,
        reference_id: input.payoutId,
        narration: toNarration(input.narration),
      },
    });

    const payout = this.readPayout(answer);
    if (!payout || payout.referenceId !== input.payoutId || payout.amountPaise !== input.amountPaise) {
      throw new PayoutOutcomeUnknownError(`Could not ${action}: the answer does not describe the payout that was sent`);
    }
    return payout;
  }

  /**
   * Null only when the provider has answered that it has no such payout. Shortly after an unknown outcome
   * that is not final, because the provider may still be working on the call. Every failure is a
   * `PayoutOutcomeUnknownError`, also a refusal: a question that was refused says nothing about the payout.
   */
  async findPayoutByReference(payoutId: string): Promise<ProviderPayout | null> {
    const action = `look up payout ${payoutId}`;
    const path = this.payoutListPath({ reference_id: payoutId });
    const { entity, count, items } = await this.request({ action, method: 'GET', path }).catch((error: unknown) => {
      if (error instanceof PayoutRefusedError) throw new PayoutOutcomeUnknownError(error.message);
      throw error;
    });

    if (entity === 'collection' && Array.isArray(items)) {
      if (items.length === 0 && count === 0) return null;
      const payout = this.readPayout(items[0]);
      if (items.length === 1 && payout?.referenceId === payoutId) return payout;
    }
    throw new PayoutOutcomeUnknownError(`Could not ${action}: the answer is not a list with this payout only`);
  }

  private payoutListPath(filter: Record<string, string>): string {
    return `/payouts?${new URLSearchParams({ account_number: this.#accountNumber, ...filter })}`;
  }

  private async request(call: ProviderCall): Promise<Record<string, unknown>> {
    const { status, body } = await this.send(call);
    if (status >= 200 && status < 300 && isRecord(body)) return body;

    const error = isRecord(body) && isRecord(body.error) ? body.error : {};
    const description = this.withoutSecrets(String(error.description ?? 'no reason given'), call.vendorAccountNumber);
    const message = `Could not ${call.action} (status ${status}): ${description}`;
    throw isRefusal(status, error) ? new PayoutRefusedError(message) : new PayoutOutcomeUnknownError(message);
  }

  private async send(call: ProviderCall): Promise<ProviderAnswer> {
    let statusText = '';
    try {
      const response = await fetch(`${RAZORPAY_API}${call.path}`, {
        method: call.method,
        headers: { Authorization: `Basic ${this.basicToken()}`, 'Content-Type': 'application/json', ...call.headers },
        body: call.body && JSON.stringify(call.body),
        // A followed redirect would send the payout again, or read another page as its answer.
        redirect: 'manual',
        signal: AbortSignal.timeout(TIME_LIMIT_MS),
      });
      statusText = ` (status ${response.status})`;
      return { status: response.status, body: await response.json() };
    } catch {
      // The original error is left out on purpose: it can hold the address, and so the account number.
      throw new PayoutOutcomeUnknownError(`Could not ${call.action}${statusText}: no readable answer from the provider`);
    }
  }

  private basicToken(): string {
    return Buffer.from(`${this.#keyId}:${this.#keySecret}`).toString('base64');
  }

  private readPayout(value: unknown): ProviderPayout | null {
    if (!isRecord(value)) return null;
    const { id, reference_id: referenceId, status, amount: amountPaise, status_details: details } = value;
    if (typeof id !== 'string' || typeof referenceId !== 'string') return null;
    if (typeof status !== 'string' || typeof amountPaise !== 'number') return null;

    const reason = isRecord(details) && typeof details.description === 'string' ? details.description : undefined;
    return { id, referenceId, status, amountPaise, statusReason: reason && this.withoutSecrets(reason) };
  }

  /** Hides the keys, and leaves the last four characters of account numbers and of long numbers. */
  private withoutSecrets(text: string, vendorAccountNumber?: string): string {
    let safeText = text;
    for (const key of [this.basicToken(), this.#keySecret, this.#keyId]) safeText = safeText.replaceAll(key, '[hidden]');
    for (const account of [this.#accountNumber, vendorAccountNumber]) {
      if (account) safeText = safeText.replaceAll(account, lastFour(account));
    }
    return safeText.replace(LONG_NUMBER, lastFour);
  }
}

function lastFour(accountNumber: string): string {
  return `…${accountNumber.slice(-4)}`;
}

/**
 * True when the provider itself says that the request was bad. An error about the idempotency key is
 * not a refusal: it means that a payout with this key exists.
 */
function isRefusal(status: number, error: Record<string, unknown>): boolean {
  const isClientError = status >= 400 && status < 500 && !UNCERTAIN_STATUSES.includes(status);
  const isBadRequest = String(error.code).startsWith('BAD_REQUEST');
  return isClientError && isBadRequest && !/idempoten/i.test(JSON.stringify(error));
}

function readId(answer: Record<string, unknown>, action: string): string {
  if (typeof answer.id !== 'string') throw new PayoutOutcomeUnknownError(`Could not ${action}: the answer has no id`);
  return answer.id;
}

/** The bank statement takes letters, digits and spaces only. */
function toNarration(text: string): string {
  const cleanText = text.replace(/[^A-Za-z0-9]+/g, ' ').trim();
  return cleanText.slice(0, NARRATION_MAX_LENGTH).trim() || NARRATION_FALLBACK;
}
