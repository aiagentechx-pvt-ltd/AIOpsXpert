import { createHmac } from 'crypto';
import { inspect } from 'util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyRazorpayWebhookSignature } from './razorpay.connector';
import { PayoutOutcomeUnknownError, PayoutRefusedError, RazorpayPayoutClient } from './razorpay-payout.client';

const KEY_ID = 'rzp_test_key';
const KEY_SECRET = 'key-secret';
const BASIC_TOKEN = Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64');
const OWN_ACCOUNT = '7878780080316316';
// Without a long run of digits, so that only the rule for known account numbers can hide it.
const VENDOR_ACCOUNT = '12AB34CD56EF';
const SECRETS = [KEY_ID, KEY_SECRET, BASIC_TOKEN, OWN_ACCOUNT, VENDOR_ACCOUNT];

const PAYOUT_ID = '7d5f0c8e-2b1a-4c3d-9e8f-1a2b3c4d5e6f';
const PAYOUT = { payoutId: PAYOUT_ID, fundAccountId: 'fa_1', amountPaise: 123450, narration: 'Invoice INV 42' };
const ACCEPTED = { id: 'pout_1', entity: 'payout', status: 'processing', amount: 123450, reference_id: PAYOUT_ID };
const BANK_ACCOUNT = {
  contactId: 'cont_1',
  holderName: 'Asha Traders',
  ifsc: 'HDFC0000053',
  accountNumber: VENDOR_ACCOUNT,
};

const fetchStandIn = vi.fn<typeof fetch>();

function newClient(): RazorpayPayoutClient {
  return new RazorpayPayoutClient(KEY_ID, KEY_SECRET, OWN_ACCOUNT);
}

function answerWith(status: number, body: unknown): void {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  fetchStandIn.mockImplementation(async () => new Response(text, { status }));
}

function refusal(description: string) {
  return { error: { code: 'BAD_REQUEST_ERROR', description, source: 'business', reason: 'input_validation_failed' } };
}

function listOf(...items: unknown[]) {
  return { entity: 'collection', count: items.length, items };
}

function sentRequest(call = 0) {
  const [url, init] = fetchStandIn.mock.calls.at(call) ?? [];
  return { url, method: init?.method, headers: init?.headers, body: init?.body, redirect: init?.redirect };
}

async function errorOf(outcome: Promise<unknown>): Promise<Error> {
  const error = await outcome.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof Error)) throw new Error('The call did not fail');
  return error;
}

beforeEach(() => {
  fetchStandIn.mockReset();
  vi.stubGlobal('fetch', fetchStandIn);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RazorpayPayoutClient.createPayout', () => {
  it('#286 TC1 a payout is sent with our id as its key and reference', async () => {
    answerWith(200, ACCEPTED);

    await newClient().createPayout(PAYOUT);
    await newClient().createPayout(PAYOUT);

    const { body, ...request } = sentRequest();
    expect(request).toEqual({
      url: 'https://api.razorpay.com/v1/payouts',
      method: 'POST',
      headers: {
        Authorization: `Basic ${BASIC_TOKEN}`,
        'Content-Type': 'application/json',
        'X-Payout-Idempotency': PAYOUT_ID,
      },
      redirect: 'manual',
    });
    expect(JSON.parse(String(body))).toEqual({
      account_number: OWN_ACCOUNT,
      fund_account_id: 'fa_1',
      amount: 123450,
      currency: 'INR',
      mode: 'NEFT',
      purpose: 'vendor bill',
      queue_if_low_balance: false,
      reference_id: PAYOUT_ID,
      narration: 'Invoice INV 42',
    });
    expect(sentRequest(1)).toEqual(sentRequest(0));
  });

  it.each([
    { narration: 'INV/2026-42 (May) & more', sent: 'INV 2026 42 May more' },
    { narration: 'Invoice 1234567890 for the spare parts', sent: 'Invoice 1234567890 for the spa' },
    { narration: 'Invoice 12345678901234567890 x y', sent: 'Invoice 12345678901234567890 x' },
    { narration: 'बिल', sent: 'Vendor bill' },
  ])('#286 TC2 the narration holds at most 30 letters, digits and spaces: $narration', async ({ narration, sent }) => {
    answerWith(200, ACCEPTED);

    await newClient().createPayout({ ...PAYOUT, narration });

    expect(JSON.parse(String(sentRequest().body))).toMatchObject({ narration: sent });
  });

  it('#286 TC3 an accepted payout is returned as the provider describes it', async () => {
    const status_details = { reason: 'low_balance', description: `Account ${OWN_ACCOUNT} has a low balance` };
    answerWith(200, { ...ACCEPTED, status: 'queued', status_details });

    expect(await newClient().createPayout(PAYOUT)).toEqual({
      id: 'pout_1',
      referenceId: PAYOUT_ID,
      status: 'queued',
      amountPaise: 123450,
      statusReason: 'Account …6316 has a low balance',
    });
  });

  it.each([
    { status: 400, body: refusal('The amount is too small'), error: PayoutRefusedError },
    { status: 401, body: refusal('Authentication failed'), error: PayoutRefusedError },
    { status: 400, body: refusal('Different request body for the same idempotency key'), error: PayoutOutcomeUnknownError },
    { status: 400, body: { error: { code: 'SERVER_ERROR', description: 'x' } }, error: PayoutOutcomeUnknownError },
    { status: 403, body: '<html>Forbidden</html>', error: PayoutOutcomeUnknownError },
    { status: 403, body: {}, error: PayoutOutcomeUnknownError },
    { status: 408, body: refusal('x'), error: PayoutOutcomeUnknownError },
    { status: 409, body: refusal('x'), error: PayoutOutcomeUnknownError },
    { status: 429, body: refusal('x'), error: PayoutOutcomeUnknownError },
    { status: 500, body: refusal('x'), error: PayoutOutcomeUnknownError },
    { status: 502, body: '<html>Bad gateway</html>', error: PayoutOutcomeUnknownError },
    { status: 307, body: ACCEPTED, error: PayoutOutcomeUnknownError },
    { status: 200, body: {}, error: PayoutOutcomeUnknownError },
    { status: 200, body: 'not JSON', error: PayoutOutcomeUnknownError },
    { status: 200, body: { ...ACCEPTED, reference_id: 'another' }, error: PayoutOutcomeUnknownError },
    { status: 200, body: { ...ACCEPTED, amount: 1 }, error: PayoutOutcomeUnknownError },
  ])('#286 TC3 answer $status becomes $error.name: $body', async ({ status, body, error }) => {
    answerWith(status, body);

    expect((await errorOf(newClient().createPayout(PAYOUT))).constructor).toBe(error);
    expect(fetchStandIn).toHaveBeenCalledTimes(1);
  });

  it.each([
    { phase: 'before the answer', answer: (signal: AbortSignal) => untilAborted(signal) },
    { phase: 'while the answer is read', answer: (signal: AbortSignal) => answerThatStalls(signal) },
  ])('#286 TC4 a timeout is an unknown outcome and is not sent again: $phase', async ({ answer }) => {
    const limit = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
    fetchStandIn.mockImplementation(async (_url, init) => {
      if (!init?.signal) throw new Error('The request has no time limit');
      return answer(init.signal);
    });

    const outcome = errorOf(newClient().createPayout(PAYOUT));
    await vi.waitFor(() => expect(fetchStandIn).toHaveBeenCalled());
    limit.abort();

    expect(await outcome).toBeInstanceOf(PayoutOutcomeUnknownError);
    expect(timeout).toHaveBeenCalledWith(15_000);
    expect(fetchStandIn).toHaveBeenCalledTimes(1);
  });

  it('#286 TC4 a network error is an unknown outcome and is not sent again', async () => {
    fetchStandIn.mockRejectedValue(new TypeError('fetch failed'));

    expect(await errorOf(newClient().createPayout(PAYOUT))).toBeInstanceOf(PayoutOutcomeUnknownError);
    expect(fetchStandIn).toHaveBeenCalledTimes(1);
  });
});

describe('RazorpayPayoutClient secrets', () => {
  const REPEATED_SECRETS = `Not allowed: ${SECRETS.join(', ')}, 1234 5678 9012`;

  function expectNoSecret(printed: string): void {
    for (const secret of [...SECRETS, '1234 5678 9012']) expect(printed).not.toContain(secret);
  }

  function printed(value: Error | RazorpayPayoutClient): string {
    return [String(value), JSON.stringify(value), inspect(value, { depth: null, showHidden: true })].join('\n');
  }

  it.each([400, 500])('#286 TC5 an error shows no key and no account number: answer %i', async (status) => {
    answerWith(status, refusal(REPEATED_SECRETS));

    const error = await errorOf(newClient().createBankFundAccount(BANK_ACCOUNT));

    expect(error.message).toContain('Not allowed');
    expect(error.message).toContain('…56EF');
    expectNoSecret(`${error.stack} ${printed(error)}`);
  });

  it('#286 TC5 an error shows no key and no account number: network error', async () => {
    fetchStandIn.mockRejectedValue(new TypeError(REPEATED_SECRETS, { cause: new Error(REPEATED_SECRETS) }));

    const error = await errorOf(newClient().findPayoutByReference(PAYOUT_ID));

    expect(error.message).toContain(`look up payout ${PAYOUT_ID}`);
    expectNoSecret(`${error.stack} ${printed(error)}`);
  });

  it('#286 TC5 a printed client shows no key and no account number', () => {
    expectNoSecret(printed(newClient()));
  });
});

describe('RazorpayPayoutClient.findPayoutByReference', () => {
  it('#286 a payout is looked up by our id', async () => {
    answerWith(200, listOf(ACCEPTED));

    expect(await newClient().findPayoutByReference(PAYOUT_ID)).toMatchObject({ id: 'pout_1', status: 'processing' });
    expect(sentRequest()).toMatchObject({
      url: `https://api.razorpay.com/v1/payouts?account_number=${OWN_ACCOUNT}&reference_id=${PAYOUT_ID}`,
      method: 'GET',
    });
  });

  it('#286 only an empty list means that the provider does not know the payout', async () => {
    answerWith(200, listOf());

    expect(await newClient().findPayoutByReference(PAYOUT_ID)).toBeNull();
  });

  it.each([
    { status: 200, body: {} },
    { status: 200, body: { entity: 'collection', count: 1, items: [] } },
    { status: 200, body: { entity: 'collection', items: [] } },
    { status: 200, body: { count: 0, items: [] } },
    { status: 200, body: listOf({ ...ACCEPTED, reference_id: 'another' }) },
    { status: 200, body: listOf(ACCEPTED, ACCEPTED) },
    { status: 401, body: refusal('Authentication failed') },
    { status: 404, body: refusal('Not found') },
    { status: 500, body: refusal('x') },
  ])('#286 any other answer to the look-up is an unknown outcome: $status $body', async ({ status, body }) => {
    answerWith(status, body);

    expect(await errorOf(newClient().findPayoutByReference(PAYOUT_ID))).toBeInstanceOf(PayoutOutcomeUnknownError);
  });
});

describe('RazorpayPayoutClient setup calls', () => {
  it('#286 a vendor becomes a contact with our vendor id as its reference', async () => {
    answerWith(201, { id: 'cont_1', entity: 'contact' });

    expect(await newClient().createVendorContact({ vendorId: 'vendor-1', name: 'Asha Traders' })).toBe('cont_1');
    expect(sentRequest()).toMatchObject({ url: 'https://api.razorpay.com/v1/contacts', method: 'POST' });
    expect(JSON.parse(String(sentRequest().body))).toEqual({
      name: 'Asha Traders',
      type: 'vendor',
      reference_id: 'vendor-1',
    });
  });

  it('#286 a bank account becomes a fund account of the contact', async () => {
    answerWith(201, { id: 'fa_1', entity: 'fund_account' });

    expect(await newClient().createBankFundAccount(BANK_ACCOUNT)).toBe('fa_1');
    expect(sentRequest()).toMatchObject({ url: 'https://api.razorpay.com/v1/fund_accounts', method: 'POST' });
    expect(JSON.parse(String(sentRequest().body))).toEqual({
      contact_id: 'cont_1',
      account_type: 'bank_account',
      bank_account: { name: 'Asha Traders', ifsc: 'HDFC0000053', account_number: VENDOR_ACCOUNT },
    });
  });

  it('#286 the connection test reads one payout and refuses wrong keys', async () => {
    answerWith(200, listOf());
    await newClient().testConnection();

    expect(sentRequest()).toMatchObject({
      url: `https://api.razorpay.com/v1/payouts?account_number=${OWN_ACCOUNT}&count=1`,
      method: 'GET',
      body: undefined,
    });

    answerWith(401, refusal('Authentication failed'));
    expect(await errorOf(newClient().testConnection())).toBeInstanceOf(PayoutRefusedError);
  });
});

it('#286 the signature of an event is checked without a client', () => {
  const signature = createHmac('sha256', 'webhook-secret').update('{"a":1}').digest('hex');

  expect(verifyRazorpayWebhookSignature('{"a":1}', signature, 'webhook-secret')).toBe(true);
  expect(verifyRazorpayWebhookSignature('{"a":2}', signature, 'webhook-secret')).toBe(false);
  expect(verifyRazorpayWebhookSignature('{"a":1}', signature, '')).toBe(false);
});

function untilAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
}

async function answerThatStalls(signal: AbortSignal): Promise<Response> {
  const body = new ReadableStream({
    start: (stream) => signal.addEventListener('abort', () => stream.error(signal.reason)),
  });
  return new Response(body);
}
