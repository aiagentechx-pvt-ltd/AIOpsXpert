import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConnectPayoutAccountRequest, NoPayoutAccountResponse } from '@aiopsxpert/api-contracts';
import { PayoutClient } from './payout.client';

const ACCOUNT_URL = '/api/payouts/account';

/** The account as JSON, where a moment is a text. */
const CONNECTED_ACCOUNT = {
  connected: true,
  id: 'account-1',
  keyId: 'rzp_test_AbC123',
  mode: 'test',
  accountLastFour: '4321',
  testedAt: '2026-12-29T10:00:00.000Z',
  webhookPath: '/payouts/webhook/razorpay/account-1',
  serverAddresses: ['203.0.113.10'],
};

describe('PayoutClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  function answerWith(response: Response) {
    const fetchFromApi = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchFromApi);
    return fetchFromApi;
  }

  function apiAnswer(data: unknown): Response {
    return new Response(JSON.stringify({ success: true, data }));
  }

  it('#291 reads the payout account', async () => {
    const noAccount: NoPayoutAccountResponse = { connected: false, serverAddresses: ['203.0.113.10'] };
    const fetchFromApi = answerWith(apiAnswer(noAccount));

    expect(await new PayoutClient('/api').findAccount()).toEqual(noAccount);
    expect(fetchFromApi).toHaveBeenCalledWith(ACCOUNT_URL, expect.objectContaining({ method: 'GET' }));
  });

  it('#291 connects an account and returns its webhook secret', async () => {
    const request: ConnectPayoutAccountRequest = {
      keyId: 'rzp_test_AbC123',
      keySecret: 'typed-value',
      accountNumber: '7878780080014321',
    };
    const connected = { ...CONNECTED_ACCOUNT, webhookSecret: 'shown-once' };
    const fetchFromApi = answerWith(apiAnswer(connected));

    expect(await new PayoutClient('/api').connectAccount(request)).toEqual(connected);
    expect(fetchFromApi).toHaveBeenCalledWith(
      ACCOUNT_URL,
      expect.objectContaining({ method: 'POST', body: JSON.stringify(request) }),
    );
  });

  it('#291 tests the connected account', async () => {
    const fetchFromApi = answerWith(apiAnswer(CONNECTED_ACCOUNT));

    expect(await new PayoutClient('/api').testAccount()).toEqual(CONNECTED_ACCOUNT);
    expect(fetchFromApi).toHaveBeenCalledWith(`${ACCOUNT_URL}/test`, expect.objectContaining({ method: 'POST' }));
  });

  it('#291 removes the account, which the API answers without content', async () => {
    const fetchFromApi = answerWith(new Response(null, { status: 204 }));

    expect(await new PayoutClient('/api').removeAccount()).toBeUndefined();
    expect(fetchFromApi).toHaveBeenCalledWith(ACCOUNT_URL, expect.objectContaining({ method: 'DELETE' }));
  });
});
