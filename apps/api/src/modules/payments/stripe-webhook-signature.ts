import { createHmac, timingSafeEqual } from 'crypto';

const MAX_TIME_DIFFERENCE_SECONDS = 5 * 60;

interface StripeWebhookRequest {
  rawBody: string;
  signatureHeader: string;
  secret: string;
  now: Date;
}

/**
 * Checks the `stripe-signature` header of a webhook request.
 *
 * The header is `t=<seconds>,v1=<signature>[,v1=<signature>]`. The signed text is `<t>.<raw body>`.
 * There are several `v1` values while a secret is being replaced; one correct value is enough.
 */
export function verifyStripeSignature({ rawBody, signatureHeader, secret, now }: StripeWebhookRequest): boolean {
  const parts = signatureHeader.split(',').map((part) => part.trim());
  const times = valuesOf(parts, 't=');
  const signatures = valuesOf(parts, 'v1=');

  const [time] = times;
  if (times.length !== 1 || !/^\d+$/.test(time)) return false;

  const differenceInSeconds = now.getTime() / 1000 - Number(time);
  if (Math.abs(differenceInSeconds) > MAX_TIME_DIFFERENCE_SECONDS) return false;

  const expected = createHmac('sha256', secret).update(`${time}.${rawBody}`).digest('hex');
  return signatures.some((signature) => isSameSignature(signature, expected));
}

function valuesOf(parts: string[], prefix: string): string[] {
  return parts.filter((part) => part.startsWith(prefix)).map((part) => part.slice(prefix.length));
}

/** Constant-time, so the response time says nothing about the expected signature. */
function isSameSignature(received: string, expected: string): boolean {
  const receivedBytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  // timingSafeEqual throws when the lengths differ.
  return receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes);
}
