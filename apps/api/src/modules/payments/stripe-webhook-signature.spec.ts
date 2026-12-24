import { createHmac } from 'crypto';
import { describe, expect, it } from 'vitest';
import { verifyStripeSignature } from './stripe-webhook-signature';

const SECRET = 'configured-for-this-test';
const BODY = '{"type":"payment_intent.succeeded"}';
const NOW = new Date('2026-12-24T09:00:00Z');
const NOW_SECONDS = NOW.getTime() / 1000;

/** Signs over the time as written, so a refused time is refused for the time and not for the signature. */
function headerFor(time: string): string {
  const signature = createHmac('sha256', SECRET).update(`${time}.${BODY}`).digest('hex');
  return `t=${time},v1=${signature}`;
}

describe('verifyStripeSignature', () => {
  it.each([
    ['now', NOW_SECONDS],
    ['5 minutes ago', NOW_SECONDS - 300],
    ['5 minutes ahead', NOW_SECONDS + 300],
  ])('#222 TC2 accepts a signature made %s', (_case, time) => {
    expect(verifyStripeSignature({ rawBody: BODY, signatureHeader: headerFor(String(time)), secret: SECRET, now: NOW })).toBe(true);
  });

  it.each([
    ['more than 5 minutes ago', headerFor(String(NOW_SECONDS - 301))],
    ['more than 5 minutes ahead', headerFor(String(NOW_SECONDS + 301))],
    ['at a time that is not a number', headerFor('soon')],
    ['at no time', headerFor('')],
    ['with two times', `t=${NOW_SECONDS},${headerFor(String(NOW_SECONDS))}`],
    ['with no v1 value', `t=${NOW_SECONDS}`],
    ['under another scheme', headerFor(String(NOW_SECONDS)).replace('v1=', 'v0=')],
    ['with characters that are not hexadecimal', `t=${NOW_SECONDS},v1=${'é'.repeat(64)}`],
    ['in another format', 'not-a-signature'],
    ['with nothing in it', ''],
  ])('#222 TC3 refuses a signature made %s', (_case, signatureHeader) => {
    expect(verifyStripeSignature({ rawBody: BODY, signatureHeader, secret: SECRET, now: NOW })).toBe(false);
  });
});
